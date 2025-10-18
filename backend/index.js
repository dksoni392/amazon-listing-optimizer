require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const puppeteer = require('puppeteer');
const { CohereClient } = require('cohere-ai');

const app = express();
app.use(cors());
app.use(express.json());

// --- Database Connection Pool ---
const dbPool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// --- INITIALIZE COHERE CLIENT ---
const cohere = new CohereClient({
    token: process.env.COHERE_API_KEY,
});


// --- Web Scraping Function (Updated & More Robust) ---
async function scrapeAmazonProduct(asin) {
    console.log(`Scraping ASIN: ${asin}...`);
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
    
    try {
        await page.goto(`https://www.amazon.in/dp/${asin}`, { waitUntil: 'networkidle2' });

        const productDetails = await page.evaluate(() => {
            // General product selectors (electronics, etc.)
            let title = document.getElementById('productTitle')?.innerText.trim() || '';
            let bullets = Array.from(document.querySelectorAll('#feature-bullets ul li .a-list-item'))
                                .map(el => el.innerText.trim())
                                .join('\n');
            let description = document.getElementById('productDescription')?.innerText.trim() || '';

            // Fallback for books if the general selectors fail
            if (!description) {
                const bookDescriptionElement = document.getElementById('bookDescription_feature_div');
                if (bookDescriptionElement) {
                    description = bookDescriptionElement.innerText.trim();
                }
            }
            if (!bullets) {
                const detailBulletsElement = document.getElementById('detailBullets_feature_div');
                if (detailBulletsElement) {
                    bullets = Array.from(detailBulletsElement.querySelectorAll('ul li .a-list-item'))
                                    .map(el => el.innerText.trim())
                                    .join('\n');
                }
            }
            
            return { title, bullets, description };
        });

        await browser.close();
        console.log('Scraping successful.');
        return productDetails;
    } catch (error) {
        await browser.close();
        console.error('Error during scraping:', error);
        throw new Error('Failed to scrape Amazon product page.');
    }
}

// --- API Endpoint to Optimize ---
app.post('/api/optimize', async (req, res) => {
    const { asin } = req.body;
    if (!asin) {
        return res.status(400).json({ error: 'ASIN is required' });
    }

    try {
        // 1. CHECK DATABASE CACHE FIRST
        console.log(`Checking cache for ASIN: ${asin}...`);
        const [history] = await dbPool.query(
            'SELECT * FROM optimizations WHERE asin = ? ORDER BY created_at DESC LIMIT 1',
            [asin]
        );

        if (history.length > 0) {
            console.log('Cache hit! Returning stored optimization.');
            const latestOptimization = history[0];
            const response = {
                original: {
                    title: latestOptimization.original_title,
                    bullets: latestOptimization.original_bullets,
                    description: latestOptimization.original_description,
                },
                optimized: {
                    optimized_title: latestOptimization.optimized_title,
                    optimized_bullets: latestOptimization.optimized_bullets,
                    optimized_description: latestOptimization.optimized_description,
                    suggested_keywords: latestOptimization.suggested_keywords,
                },
            };
            return res.json(response);
        }
        
        console.log('Cache miss. Proceeding with live optimization.');
        
        // 2. SCRAPE DATA AFTER CACHE MISS
        const originalData = await scrapeAmazonProduct(asin);
        if (!originalData.title) {
            return res.status(404).json({ error: 'Product not found or failed to scrape title.' });
        }

        // 3. CALL COHERE API
        console.log('Sending data to Cohere...');
        
        const userMessage = `Please optimize the following Amazon product details.
            
            **Original Product Details:**
            * Title: ${originalData.title}
            * Bullet Points: ${originalData.bullets}
            * Description: ${originalData.description}
            
            Based on these details, generate a JSON object with the following structure:
            {
              "optimized_title": "A keyword-rich but readable title under 150 characters.",
              "optimized_bullets": "5 clear, benefit-oriented bullet points, separated by '\\n'.",
              "optimized_description": "A persuasive description using simple HTML like <p> and <b>.",
              "suggested_keywords": "A comma-separated string of 3-5 new, relevant keywords."
            }
            
            You must respond with only the raw JSON object, starting with { and ending with }. Do not include any other text, explanations, or markdown formatting.`;

        const response = await cohere.chat({
            model: "command-nightly",
            preamble: "You are an expert Amazon SEO and e-commerce copywriter. Your task is to optimize an Amazon product listing and return the output as a valid JSON object.",
            message: userMessage,
        });
        
        const optimizedData = JSON.parse(response.text);
        console.log('Cohere optimization successful.');

        // 4. SAVE TO DATABASE
        const query = `INSERT INTO optimizations (asin, original_title, original_bullets, original_description, optimized_title, optimized_bullets, optimized_description, suggested_keywords) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        await dbPool.query(query, [asin, originalData.title, originalData.bullets, originalData.description, optimizedData.optimized_title, optimizedData.optimized_bullets, optimizedData.optimized_description, optimizedData.suggested_keywords]);

        res.json({ original: originalData, optimized: optimizedData });

    } catch (error) {
        console.error('Optimization error:', error);
        res.status(500).json({ error: 'An internal server error occurred.' });
    }
});


// --- API Endpoint to Get History ---
app.get('/api/history/:asin', async (req, res) => {
    const { asin } = req.params;
    try {
        const [rows] = await dbPool.query('SELECT * FROM optimizations WHERE asin = ? ORDER BY created_at DESC', [asin]);
        res.json(rows);
    } catch (error) {
        console.error('History fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch history.' });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT} 🚀`);
});