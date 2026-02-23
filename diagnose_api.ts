import axios from "axios";
import * as cheerio from "cheerio";

async function runBulkTest() {
    const urls = [
        'https://www.ksml.fi/paikalliset/6413773',
        'https://yle.fi/a/74-20143803',
        'https://yle.fi/a/74-20178613',
        'https://yle.fi/a/74-20155953'
    ];

    console.log(`Starting bulk test for ${urls.length} URLs...`);

    for (const url of urls) {
        console.log(`--- Testing: ${url} ---`);
        try {
            const response = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                },
                timeout: 20000,
                validateStatus: () => true
            });

            console.log(`Status: ${response.status}`);
            if (response.status >= 400) {
                console.log(`Skip: Error status`);
                continue;
            }

            const $ = cheerio.load(response.data);
            $('script, style, nav, footer, header, aside, iframe, noscript, svg').remove();

            const title = $('title').text().trim() || $('h1').first().text().trim();
            const content = $('main').text() || $('article').text() || $('body').text();
            const cleanContent = content.replace(/\s+/g, ' ').trim().slice(0, 5000); // Small slice for log

            console.log(`Title: ${title}`);
            console.log(`Content Length: ${content.length}`);
            console.log(`Snippet: ${cleanContent.slice(0, 100)}...`);

            console.log(`Memory Usage: ${JSON.stringify(process.memoryUsage().heapUsed / 1024 / 1024)} MB`);
        } catch (error: any) {
            console.error(`FAILED: ${error.message}`);
        }
    }
    console.log("Bulk test finished.");
}

runBulkTest();
