#!/bin/sh

# Start Hardhat node in the background
echo "Starting Hardhat Node..."
npx hardhat node --hostname 0.0.0.0 &

# Wait for the node to be ready
echo "Waiting for node to initialize..."
sleep 10

# Deploy contracts
echo "Deploying contracts..."
npx hardhat run scripts/deploy.js --network localhost

# Keep the container running
wait
