const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Authorization-Governed Vault System", function () {
    let AuthorizationManager, authManager;
    let SecureVault, vault;
    let owner, user, otherAccount;

    // EIP-712 Domain Constants
    const SIGNING_DOMAIN = "AuthorizationManager";
    const SIGNATURE_VERSION = "1";

    beforeEach(async function () {
        [owner, user, otherAccount] = await ethers.getSigners();

        AuthorizationManager = await ethers.getContractFactory("AuthorizationManager");
        authManager = await AuthorizationManager.deploy();
        await authManager.waitForDeployment();

        SecureVault = await ethers.getContractFactory("SecureVault");
        vault = await SecureVault.deploy(await authManager.getAddress());
        await vault.waitForDeployment();
    });

    async function createSignature(signer, vaultAddr, recipient, amount, nonce, validUntil) {
        const chainId = (await ethers.provider.getNetwork()).chainId;
        const authManagerAddr = await authManager.getAddress();

        const domain = {
            name: SIGNING_DOMAIN,
            version: SIGNATURE_VERSION,
            chainId: chainId,
            verifyingContract: authManagerAddr,
        };

        const types = {
            Authorization: [
                { name: "vault", type: "address" },
                { name: "recipient", type: "address" },
                { name: "amount", type: "uint256" },
                { name: "nonce", type: "bytes32" },
                { name: "validUntil", type: "uint256" },
            ],
        };

        const value = {
            vault: vaultAddr,
            recipient: recipient,
            amount: amount,
            nonce: nonce,
            validUntil: validUntil,
        };

        return await signer.signTypedData(domain, types, value);
    }

    describe("Deposit", function () {
        it("Should accept deposits", async function () {
            await expect(
                owner.sendTransaction({
                    to: await vault.getAddress(),
                    value: ethers.parseEther("1.0"),
                })
            )
                .to.emit(vault, "Deposit")
                .withArgs(owner.address, ethers.parseEther("1.0"));

            expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(
                ethers.parseEther("1.0")
            );
        });
    });

    describe("Withdrawal with Authorization", function () {
        let nonce;
        const amount = ethers.parseEther("0.5");
        const validUntil = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now

        beforeEach(async function () {
            // Fund the vault
            await owner.sendTransaction({
                to: await vault.getAddress(),
                value: ethers.parseEther("1.0"),
            });
            nonce = ethers.hexlify(ethers.randomBytes(32));
        });

        it("Should allow withdrawal with valid signature", async function () {
            const signature = await createSignature(
                owner, // signer
                await vault.getAddress(),
                user.address,
                amount,
                nonce,
                validUntil
            );

            // Verify balance change and event emission separately to avoid chaining error
            const tx = vault.withdraw(amount, user.address, nonce, validUntil, signature);

            await expect(tx).to.changeEtherBalances(
                [vault, user],
                [-amount, amount]
            );

            await expect(tx)
                .to.emit(vault, "Withdrawal")
                .withArgs(user.address, amount, nonce);
        });

        it("Should fail if signature is from unauthorized singer", async function () {
            // Signed by 'otherAccount' who is NOT the owner of AuthManager
            const signature = await createSignature(
                otherAccount,
                await vault.getAddress(),
                user.address,
                amount,
                nonce,
                validUntil
            );

            await expect(
                vault.withdraw(amount, user.address, nonce, validUntil, signature)
            ).to.be.revertedWithCustomError(authManager, "InvalidSignature");
        });

        it("Should prevent replay attacks (double use of nonce)", async function () {
            const signature = await createSignature(
                owner,
                await vault.getAddress(),
                user.address,
                amount,
                nonce,
                validUntil
            );

            // First withdrawal ok
            await vault.withdraw(amount, user.address, nonce, validUntil, signature);

            // Second attempt with same signature
            await expect(
                vault.withdraw(amount, user.address, nonce, validUntil, signature)
            ).to.be.revertedWithCustomError(authManager, "AuthorizationAlreadyUsed");
        });

        it("Should fail if vault address mismatch", async function () {
            const signature = await createSignature(
                owner,
                otherAccount.address, // Wrong vault address in signature
                user.address,
                amount,
                nonce,
                validUntil
            );

            // The signature is valid for 'otherAccount' vault, but we are calling 'vault'
            // Inside verifyAuthorization, it reconstructs hash with msg.sender (which is 'vault')
            // So the reconstructed hash will differ from signed hash => ecrecover gives different address => invalid
            await expect(
                vault.withdraw(amount, user.address, nonce, validUntil, signature)
            ).to.be.revertedWithCustomError(authManager, "InvalidSignature");
        });

        it("Should fail if amount mismatch", async function () {
            const signature = await createSignature(
                owner,
                await vault.getAddress(),
                user.address,
                amount,
                nonce,
                validUntil
            );

            // Try to withdraw MORE than authorized
            const attemptedAmount = ethers.parseEther("0.6");

            await expect(
                vault.withdraw(attemptedAmount, user.address, nonce, validUntil, signature)
            ).to.be.revertedWithCustomError(authManager, "InvalidSignature");
        });

        it("Should fail if expired", async function () {
            const expiredTime = Math.floor(Date.now() / 1000) - 3600;
            const signature = await createSignature(
                owner,
                await vault.getAddress(),
                user.address,
                amount,
                nonce,
                expiredTime
            );

            await expect(
                vault.withdraw(amount, user.address, nonce, expiredTime, signature)
            ).to.be.revertedWithCustomError(authManager, "AuthorizationExpired");
        });
    });
});
