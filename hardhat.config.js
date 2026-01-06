require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
    solidity: "0.8.20",
    networks: {
        hardhat: {
            chainId: 1337
        },
        // Configuration for local dockerized node if needed
        localdocker: {
            url: "http://127.0.0.1:8545",
            chainId: 1337,
            accounts: "remote" // Expecting node to have accounts, or we can use hardhat's default mnemonic
        }
    },
    paths: {
        tests: "./tests"
    }
};
