import { sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';
import { randomIntBetween } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';

// Custom metrics
const runDuration = new Trend('run_duration');
const successfulRuns = new Counter('successful_runs');
const failedRuns = new Counter('failed_runs');

// URL of your Agent Server
const BASE_URL = __ENV.BASE_URL || 'http://localhost:9123';
// LangSmith API key only needed with a custom server endpoint
const LANGSMITH_API_KEY = __ENV.LANGSMITH_API_KEY;

// Params for the runner
const LOAD_SIZE = parseInt(__ENV.LOAD_SIZE || '500');
const LEVELS = parseInt(__ENV.LEVELS || '2');
const PLATEAU_DURATION = parseInt(__ENV.PLATEAU_DURATION || '300');
const STATEFUL = __ENV.STATEFUL === 'true';

const stages = [];
for (let i = 1; i <= LEVELS; i++) {
  stages.push({ duration: '60s', target: LOAD_SIZE * i });
}
stages.push({ duration: `${PLATEAU_DURATION}s`, target: LOAD_SIZE * LEVELS});
stages.push({ duration: '60s', target: 0 }); // Ramp down


// Test configuration
export let options = {
  scenarios: {
    constant_load: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages,
      gracefulRampDown: '120s',
    },
  },
  thresholds: {
    'http_req_failed': ['rate<0.01'],   // Error rate should be less than 1%
  },
};

// Main test function
export default function() {
  const startTime = new Date().getTime();

  // Prepare the request payload
  const headers = { 'Content-Type': 'application/json' };
  if (LANGSMITH_API_KEY) {
    headers['x-api-key'] = LANGSMITH_API_KEY;
  }
  const requestParams = {
    headers,
    timeout: '120s',  // k6 request timeout slightly longer than the server timeout
  };

  let result;
  try {
    let url = `${BASE_URL}/runs/wait`;
    if (STATEFUL) {
      const response = http.post(`${BASE_URL}/threads`, '{}', requestParams);
      const threadId = response.json().thread_id;
      url = `${BASE_URL}/threads/${threadId}/runs/stream`;
    }
    const payload = JSON.stringify({
      assistant_id: "benchmark", // TODO: Replace this with your assistant ID
      input: {}, // TODO: Replace this with the expecte input for your assistant
      context: {}, // TODO: Replace this with the expected context for your assistant
    });

    result = http.post(url, payload, requestParams);
  } catch (error) {
    failedRuns.add(1);
    otherErrors.add(1);
    console.log(`Unknown error running benchmark: ${error.message}`);
  }

  // Don't include verification in the duration of the request
  const duration = new Date().getTime() - startTime;

  let success = result.status === 200;
  // TODO: Add any additional validation logic specific to your assistant here

  if (success) {
    runDuration.add(duration);
    successfulRuns.add(1);
  } else {
    // Don't log the duration for failed runs
    failedRuns.add(1);
  }

  // Add a small random sleep between iterations to prevent thundering herd
  sleep(randomIntBetween(0.2, 0.5) / 1.0);
}

// Setup function
export function setup() {
  console.log(`Starting ramp benchmark`);
  return { startTime: new Date().toISOString().replace(/:/g, '-').replace(/\..+/, '') };
}

// Handle summary
export function handleSummary(data) {
  const timestamp = new Date().toISOString().replace(/:/g, '-').replace(/\..+/, '');

  // Create summary information with aggregated metrics
  const summary = {
    startTimestamp: data.setup_data.startTime,
    endTimestamp: timestamp,
    metrics: {
      totalRuns: data.metrics.successful_runs.values.count + (data.metrics.failed_runs?.values?.count || 0),
      successfulRuns: data.metrics.successful_runs.values.count,
      failedRuns: data.metrics.failed_runs?.values?.count || 0,
      successRate: data.metrics.successful_runs.values.count /
                  (data.metrics.successful_runs.values.count + (data.metrics.failed_runs?.values?.count || 0)) * 100,
      averageDuration: data.metrics.run_duration.values.avg / 1000,  // in seconds
      p95Duration: data.metrics.run_duration.values["p(95)"] / 1000, // in seconds
    }
  };

  return {
    [`summary_${timestamp}.json`]: JSON.stringify(summary, null, 2),
    stdout: JSON.stringify(summary, null, 2)  // Also print summary to console
  };
}
