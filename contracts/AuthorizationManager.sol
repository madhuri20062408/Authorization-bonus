// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "hardhat/console.sol";

contract AuthorizationManager {
    // EIP-712 Domain Separator constants
    string private constant SIGNING_DOMAIN = "AuthorizationManager";
    string private constant SIGNATURE_VERSION = "1";

    // Typehash for the Authorization struct
    // Authorization(address vault,address recipient,uint256 amount,bytes32 nonce,uint256 validUntil)
    bytes32 private constant AUTHORIZATION_TYPEHASH = keccak256(
        "Authorization(address vault,address recipient,uint256 amount,bytes32 nonce,uint256 validUntil)"
    );

    // Track consumed authorizations to prevent replays
    mapping(bytes32 => bool) public consumedAuthorizations;

    event AuthorizationConsumed(bytes32 indexed authorizationHash, address indexed user);

    error InvalidSignature();
    error AuthorizationExpired();
    error AuthorizationAlreadyUsed();

    function getDomainSeparator() public view returns (bytes32) {
        return keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(SIGNING_DOMAIN)),
                keccak256(bytes(SIGNATURE_VERSION)),
                block.chainid,
                address(this)
            )
        );
    }

    /**
     * @notice Verifies an authorization signature and marks it as consumed if valid.
     * @param vault The address of the vault requesting verification
     * @param recipient The address to receive funds
     * @param amount The amount to withdraw
     * @param nonce Unique identifier for this authorization
     * @param validUntil Timestamp this authorization is valid until
     * @param signature The secp256k1 signature
     */
    function verifyAuthorization(
        address vault,
        address recipient,
        uint256 amount,
        bytes32 nonce,
        uint256 validUntil,
        bytes calldata signature
    ) external returns (bool) {
        // Check expiration
        if (block.timestamp > validUntil) {
            revert AuthorizationExpired();
        }

        // Construct the struct hash
        bytes32 structHash = keccak256(
            abi.encode(
                AUTHORIZATION_TYPEHASH,
                vault,
                recipient,
                amount,
                nonce,
                validUntil
            )
        );

        // Construct the digest
        bytes32 digest = keccak256(
            abi.encodePacked(
                "\x19\x01",
                getDomainSeparator(),
                structHash
            )
        );

        // Check if already used
        if (consumedAuthorizations[digest]) {
            revert AuthorizationAlreadyUsed();
        }

        // Recover signer
        address signer = recoverSigner(digest, signature);
        
        // In a real system, we'd verify the signer is an authorized admin/signer.
        // For this task, we will assume we have a way to set valid signers or 
        // we accept any valid signature and the caller (Vault) decides if the signer is trusted?
        // OR the requirements say "Withdrawal permissions must originate from off-chain generated authorizations."
        // Usually there is a specific "signer" role.
        // Let's add an owner/signer to this contract or allow setting it.
        // Actually, the requirements don't explicitly say WHO signs, just "valid authorization".
        // I will add an `owner` who is the authorized signer.
        
        // However, I need to check the requirements again carefully.
        // "A specific vault instance... A specific blockchain network... A specific recipient... A specific withdrawal amount"
        // It says "Authorization Manager... confirms the authorization is acceptable".
         
        // I will add a construct-time `signer` variable.
        if (signer != owner) {
            revert InvalidSignature();
        }

        // Mark as consumed
        consumedAuthorizations[digest] = true;
        emit AuthorizationConsumed(digest, recipient);

        return true;
    }

    address public owner;

    constructor() {
        owner = msg.sender;
    }

    function recoverSigner(bytes32 digest, bytes memory signature) internal pure returns (address) {
        require(signature.length == 65, "Invalid signature length");
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(signature, 32))
            s := mload(add(signature, 64))
            v := byte(0, mload(add(signature, 96)))
        }
        return ecrecover(digest, v, r, s);
    }
}
