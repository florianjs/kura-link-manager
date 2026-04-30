/*
  Speedtest Service - Enhanced
  Measures download speed by fetching multiple large payloads concurrently.
  This approximates connection bandwidth better than a single file.
*/

// Using a large image from Unsplash (~2-3MB)
const TEST_FILE_URL = 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?ixlib=rb-4.0.3&auto=format&fit=crop&w=4000&q=100'; // Increased quality/size

export async function runSpeedtest(): Promise<number> {
    const NUM_PARALLEL_REQUESTS = 5; // Simulates multi-stream
    const requests = [];
    
    const startTime = performance.now();

    for (let i = 0; i < NUM_PARALLEL_REQUESTS; i++) {
        // Cache bust to ensure we hit the network
        requests.push(fetch(TEST_FILE_URL + '&t=' + startTime + '-' + i).then(r => r.blob()));
    }

    try {
        const blobs = await Promise.all(requests);
        const endTime = performance.now();
        
        const totalSizeFn = blobs.reduce((acc, blob) => acc + blob.size, 0);
        const durationInSeconds = (endTime - startTime) / 1000;
        
        // Calculate bits
        const sizeInBits = totalSizeFn * 8;
        const speedBps = sizeInBits / durationInSeconds;
        const speedMbps = speedBps / (1000 * 1000); // Standard Mbps uses 10^6, not 2^20 typically for network speeds, but let's stick to standard Metric. 
        // Actually fast.com uses base-10 usually. Windows uses base-2 for file transfer. Network is usually base-10 (Mbps).
        
        return parseFloat(speedMbps.toFixed(2));
    } catch (e) {
        console.error("Speedtest failed", e);
        return 0;
    }
}
