import axios from 'axios';
import * as cheerio from 'cheerio';

async function testScraping(url: string) {
    console.log(`Testing scraping for: ${url}`);
    try {
        const response = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                'Cache-Control': 'no-cache',
            },
            timeout: 10000
        });

        console.log("Status:", response.status);
        const $ = cheerio.load(response.data);
        const title = $('title').text().trim() || $('h1').first().text().trim();
        console.log("Title found:", title);

        let content = $('main').text() || $('article').text() || $('body').text();
        content = content.replace(/\s+/g, ' ').trim();
        console.log("Content length:", content.length);
        console.log("Success!");
    } catch (error: any) {
        console.error("Scraping failed!");
        console.error("Status:", error.response?.status);
        console.error("Message:", error.message);
        if (error.response?.data) {
            console.log("Data snippet:", String(error.response.data).slice(0, 500));
        }
    }
}

const targetUrl = 'https://www.ksml.fi/paikalliset/6413773';
testScraping(targetUrl);
