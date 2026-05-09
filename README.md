Wishbox - Decentralized Wish Engine
Wishbox 是一个基于 Solana 构建的去中心化愿望墙应用，旨在通过智能合约实现愿望的链上初始化与管理。本项目是开发者在学习 Ethereum Protocol Fellowship (EPF) 准备过程中的 Solana 生态实践。

🚀 项目概览
智能合约: 使用 Anchor Framework (Rust) 编写。

前端框架: Next.js + Tailwind CSS。

区块链: Solana (Localnet/Devnet)。

核心功能: 初始化愿望账户、链上数据存储。

🛠️ 技术栈 (Tech Stack)
Smart Contracts: Anchor, Rust

Frontend: Next.js, TypeScript, Solana Wallet Adapter

Development Tools: Claude Code (Agentic Coding), GitHub Actions

Environment: WSL2 (Ubuntu 22.04), Solana CLI

📦 快速开始 (Quick Start)
1. 环境准备
确保你的本地环境已安装：

Rust & Cargo

Solana CLI

Anchor Framework

Node.js & npm

2. 合约部署 (Anchor)
Bash
# 进入项目根目录
cd wishbox

# 构建并部署合约
anchor build
anchor deploy
3. 前端启动
Bash
cd app
npm install
npm run dev
🌐 部署说明 (Deployment)
Vercel 部署
本项目已适配 Vercel 自动部署。在 Vercel 中需配置以下环境变量以连接测试网：

NEXT_PUBLIC_RPC_URL: [https://api.devnet.solana.com](https://api.devnet.solana.com)

WSL2 开发备注
在 WSL2 环境下开发时，建议通过端口转发（Port Forwarding）解决 Windows 宿主机 Phantom 钱包与 WSL2 内部节点的通信问题：

PowerShell
# Windows 管理员模式下执行
netsh interface portproxy add v4tov4 listenport=8899 listenaddress=127.0.0.1 connectport=8899 connectaddress=<WSL2_IP>
📝 学习动机与目标 (Learning Motivation)
本项目是我申请 Ethereum Protocol Fellowship (EPF) 学习小组的一部分。我关注的领域包括：

Zero-Knowledge Verification (zkVerify)

Real-World Assets (RWA)

AI Agents in Web3

License
MIT

💡 如何使用这份文件？
在你的项目根目录下新建一个名为 README.md 的文件。

将上述内容复制进去。

通过以下命令推送到 GitHub：

Bash
git add README.md
git commit -m "docs: add comprehensive README"
git push origin main