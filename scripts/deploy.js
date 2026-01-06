const hre = require("hardhat");

async function main() {
    const [deployer] = await hre.ethers.getSigners();
    console.log("Deploying contracts with the account:", deployer.address);

    const AuthorizationManager = await hre.ethers.getContractFactory("AuthorizationManager");
    const authManager = await AuthorizationManager.deploy();
    await authManager.waitForDeployment();
    const authManagerAddress = await authManager.getAddress();

    console.log(`AuthorizationManager deployed to ${authManagerAddress}`);

    const SecureVault = await hre.ethers.getContractFactory("SecureVault");
    const vault = await SecureVault.deploy(authManagerAddress);
    await vault.waitForDeployment();
    const vaultAddress = await vault.getAddress();

    console.log(`SecureVault deployed to ${vaultAddress}`);

    // Output for use in other scripts/docker
    const fs = require('fs');
    const details = {
        network: hre.network.name,
        authorizationManager: authManagerAddress,
        secureVault: vaultAddress
    };

    if (!fs.existsSync("deployments")) {
        fs.mkdirSync("deployments");
    }

    fs.writeFileSync(
        `deployments/${hre.network.name}.json`,
        JSON.stringify(details, null, 2)
    );
    console.log("Deployment details saved to deployments/" + hre.network.name + ".json");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
