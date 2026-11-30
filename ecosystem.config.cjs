/**
 * PM2 Ecosystem Configuration for CALCart on VPS
 * Manages both the Next.js web application and the asynchronous worker daemon.
 */

module.exports = {
  apps: [
    {
      name: "calcart-web",
      cwd: "./apps/web",
      script: "node_modules/.bin/next",
      args: "start -p 3008",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: 3008,
      },
    },
    {
      name: "calcart-worker",
      cwd: "./apps/worker",
      script: "dist/index.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
