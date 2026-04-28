# Benchmarking

This directory contains k6 + node benchmark tooling for LangGraph API.

## Getting Started

1. Install K6: https://grafana.com/docs/k6/latest/set-up/install-k6/
1. Replace the TODOs in ramp.js with code relevant to your agent. Most importantly the assistant ID, input and any other validation that you might want to add to verify your agent has completed successfully.
1. Set the environment variables `BASE_URL` and `LANGSMITH_API_KEY` to work with your deployment.
1. Run `make benchmark-ramp`
1. Results of the run will appear in terminal and in a `summary_<timestamp>.json` file.

## Available Commands

- `make benchmark-ramp` - Ramps up load by adding LOAD_SIZE virtual users gradually over 60 seconds LEVELS times, then holds traffic at that level for PLATEAU_DURATION seconds. Gracefully ramps traffic down in the last 60 seconds. Each virtual user creates a run, waits for it to complete and does some basic validation. Feel free to customize the behavior as you want!
  - **Environment variables:**
    - `LOAD_SIZE` - The number of virtual users to add gradually every 60 seconds. Default 500.
    - `LEVELS` - The number of times to increase the load. Default 2.
    - `PLATEAU_DURATION` - The number of seconds to hold the maximum number of virtual users (LOAD_SIZE * LEVELS). Default 300.
    - `STATEFUL` - Should the run create a thread and persist checkpoints during the run. Default false.
  - **Example:**
    - `LOAD_SIZE=300 LEVELS=3 make benchmark-ramp` (60 seconds going from 0 -> 300 VUs, 60 seconds going from 300 -> 600 VUs, 60 seconds going from 600 -> 900 VUs, 900 VUs for 300s, 60s going from 900 -> 0 VUs)

- `make benchmark-reset` - Resets the deployment by deleting all threads and non-default assistants. This is good to run between benchmarks to get a fresh working environment.

## References

- [k6 docs](https://k6.io/docs/)
- [k6 JavaScript API](https://k6.io/docs/javascript-api/)
