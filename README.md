# AI Amazon Listing Optimizer 🚀

A full-stack web application that uses an AI model to scrape and optimize Amazon product listings. It features a history tracker and a database cache to improve performance and reduce API costs.

## Tech Stack

- **Frontend:** React
- **Backend:** Node.js, Express.js
- **Database:** MySQL
- **AI Service:** Cohere
- **Web Scraping:** Puppeteer

---
## Setup and Installation

1.  **Clone the Repository**
    ```bash
    git clone <your-repo-url>
    cd amazon-optimizer
    ```

2.  **Backend Setup**
    ```bash
    cd backend
    npm install
    ```
    - Create a `.env` file in the `/backend` directory and add the following variables:
      ```env
      PORT=5000
      DB_HOST=localhost
      DB_USER=root
      DB_PASSWORD=your_mysql_password
      DB_NAME=amazon_optimizations
      COHERE_API_KEY=YourCohereApiKey
      ```

3.  **Database Setup**
    - Create a MySQL database named `amazon_optimizations`.
    - Run the following SQL query to create the necessary table:
      ```sql
      CREATE TABLE optimizations (
          id INT AUTO_INCREMENT PRIMARY KEY,
          asin VARCHAR(20) NOT NULL,
          original_title TEXT,
          original_bullets TEXT,
          original_description TEXT,
          optimized_title TEXT,
          optimized_bullets TEXT,
          optimized_description TEXT,
          suggested_keywords TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      ```

4.  **Frontend Setup**
    ```bash
    cd ../frontend
    npm install
    ```

---
## Running the Application

1.  **Start the Backend Server**
    ```bash
    # From the /backend directory
    node index.js
    ```

2.  **Start the Frontend App**
    ```bash
    # From the /frontend directory
    npm start
    ```
- The application will be running at `http://localhost:3000`.s