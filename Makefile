# Benchmark commands

# Ramp up traffic to a steady load and sustain for a given duration
benchmark-ramp:
	k6 run ramp.js

# Reset the deployment to a clean state
benchmark-reset:
	node clean-cli.js
