import React, { useState } from 'react';
import axios from 'axios';
import './App.css';

function App() {
    const [asin, setAsin] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);
    const [history, setHistory] = useState([]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!asin) {
            setError('Please enter an ASIN.');
            return;
        }
        setLoading(true);
        setError('');
        setResult(null);
        setHistory([]); // Clear previous history on new submission

        try {
            const response = await axios.post('http://localhost:5000/api/optimize', { asin });
            setResult(response.data);
            fetchHistory(); // Fetch history after a new optimization
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to optimize. Check the ASIN and try again.');
        } finally {
            setLoading(false);
        }
    };

    const fetchHistory = async () => {
        if (!asin) return;
        try {
            const response = await axios.get(`http://localhost:5000/api/history/${asin}`);
            setHistory(response.data);
        } catch (err) {
            console.error('Failed to fetch history:', err);
        }
    };

    return (
        <div className="container">
            <header>
                <h1>🚀 Amazon Listing Optimizer</h1>
                <p>Enter an Amazon ASIN to scrape its details and generate an AI-powered optimization.</p>
            </header>

            <form onSubmit={handleSubmit}>
                <input
                    type="text"
                    value={asin}
                    onChange={(e) => setAsin(e.target.value)}
                    placeholder="e.g., B0F2T674FJ"
                />
                <button type="submit" disabled={loading}>
                    {loading ? 'Optimizing...' : 'Optimize Now'}
                </button>
            </form>

            {error && <p className="error-message">{error}</p>}

            {result && (
                <div className="results-grid">
                    <div className="card">
                        <h2>Original Listing</h2>
                        <h3>{result.original.title}</h3>
                        <h4>Bullet Points:</h4>
                        <ul>
                            {result.original.bullets.split('\n').map((bullet, index) => (
                                bullet && <li key={index}>{bullet}</li>
                            ))}
                        </ul>
                        <h4>Description:</h4>
                        <pre>{result.original.description}</pre>
                    </div>
                    <div className="card optimized">
                        <h2>✨ AI Optimized Listing</h2>
                        <h3>{result.optimized.optimized_title}</h3>
                        <h4>Bullet Points:</h4>
                        <ul>
                            {result.optimized.optimized_bullets.split('\n').map((bullet, index) => (
                                bullet && <li key={index}>{bullet.replace(/^[•*-]\s*/, '')}</li>
                            ))}
                        </ul>
                        <h4>Description:</h4>
                        <div dangerouslySetInnerHTML={{ __html: result.optimized.optimized_description }} />
                        <h4>Suggested Keywords:</h4>
                        <div className="keyword-container">
                            {result.optimized.suggested_keywords.split(',').map((keyword, index) => (
                                keyword.trim() && <span key={index} className="keyword-tag">{keyword.trim()}</span>
                            ))}
                        </div>
                    </div>
                </div>
            )}
            
            {history.length > 0 && (
                 <div className="history-section">
                    <h2>Optimization History for {asin}</h2>
                    {history.map((item) => (
                        <div key={item.id} className="history-item card">
                            <p><strong>Date:</strong> {new Date(item.created_at).toLocaleString()}</p>
                            <details>
                                <summary>View Optimized Details</summary>
                                <h4>Title:</h4>
                                <p>{item.optimized_title}</p>
                                <h4>Bullets:</h4>
                                <ul>
                                    {item.optimized_bullets.split('\n').map((bullet, index) => (
                                        bullet && <li key={index}>{bullet.replace(/^[•*-]\s*/, '')}</li>
                                    ))}
                                </ul>
                                <h4>Keywords:</h4>
                                <div className="keyword-container">
                                    {item.suggested_keywords.split(',').map((keyword, index) => (
                                        keyword.trim() && <span key={index} className="keyword-tag">{keyword.trim()}</span>
                                    ))}
                                </div>
                            </details>
                        </div>
                    ))}
                 </div>
            )}
        </div>
    );
}

export default App;