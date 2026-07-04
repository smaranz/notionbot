module.exports = {
  apps: [
    {
      name: "codestarters-discord-bot",
      script: "dist/index.js",
      cwd: __dirname,
      // Restart on crash, but back off if it crash-loops (bad token, etc.)
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
