// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./AuthorizationManager.sol";

contract SecureVault {
    AuthorizationManager public immutable authManager;

    event Deposit(address indexed sender, uint256 amount);
    event Withdrawal(address indexed recipient, uint256 amount, bytes32 indexed authorizationHash);

    error WithdrawalFailed();
    error Unauthorized();

    constructor(address _authManager) {
        authManager = AuthorizationManager(_authManager);
    }

    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    /**
     * @notice Withdraws funds if a valid authorization is provided.
     * @param amount The amount to withdraw
     * @param recipient The address to receive funds
     * @param nonce Unique identifier for this authorization
     * @param validUntil Timestamp this authorization is valid until
     * @param signature The secp256k1 signature from the AuthorizationManager's signer
     */
    function withdraw(
        uint256 amount,
        address recipient,
        bytes32 nonce,
        uint256 validUntil,
        bytes calldata signature
    ) external {
        // Verify authorization via external contract
        // This will revert if invalid or already consumed
        // The verifyAuthorization function returns true on success
        
        // We pass 'address(this)' as the vault address to bind authorization to THIS vault
        bool valid = authManager.verifyAuthorization(
            address(this),
            recipient,
            amount,
            nonce,
            validUntil,
            signature
        );

        if (!valid) {
            revert Unauthorized();
        }

        // Effect: Transfer funds
        // Checks-Effects-Interactions pattern implies we should update state before transfer.
        // However, the 'consumedAuthorizations' state update happened in AuthorizationManager.
        // Here we just need to ensure we have enough balance and transfer.
        // The Vault itself doesn't track per-user balances, it's a shared pool in this requirements doc ("Vault contract... holds pooled funds").
        
        require(address(this).balance >= amount, "Insufficient vault balance");

        (bool success, ) = recipient.call{value: amount}("");
        if (!success) {
            revert WithdrawalFailed();
        }

        // We can reconstruct the hash for the event or just trust the one implied by params.
        // The manager emits AuthorizationConsumed with digest.
        // We will emit Withdrawal.
        // To get the hash we'd need to duplicate logic or just rely on parameters. 
        // Let's emit what we have.
        emit Withdrawal(recipient, amount, nonce);
    }
}
