# Authorization-Governed Vault System

A decentralized system separating asset custody (`SecureVault`) from permission validation (`AuthorizationManager`).

## Overview

The system consists of:
1.  **SecureVault**: Holds funds and executes withdrawals only upon successful verification by the AuthorizationManager.
2.  **AuthorizationManager**: Validates EIP-712 signatures off-chain and ensures authorizations are used exactly once (replay protection).

## Prerequisites
- Node.js v18+
- Docker & Docker Compose

## Setup

1.  **Install Dependencies**
    ```bash
    npm install
    ```

2.  **Running Tests**
    ```bash
    npx hardhat test
    ```

3.  **Local Deployment (Docker)**
    ```bash
    docker-compose up --build
    ```
    This will:
    - Start a local Hardhat node.
    - Deploy `AuthorizationManager` and `SecureVault`.
    - Expose RPC at `http://localhost:8545`.

## Repository Structure

- `contracts/`: Smart contracts.
- `scripts/`: Deployment scripts.
- `tests/`: System tests.
- `docker/`: Docker configuration.

## Features verified
- **Deposits**: Anyone can deposit ETH.
- **Authorized Withdrawals**: Withdrawals require strong EIP-712 signatures.
- **Replay Protection**: Nonces/Hashes track used authorizations.
- **Security**: Invalid signatures, wrong contexts (vault/amount), and expiration are strictly enforced.
