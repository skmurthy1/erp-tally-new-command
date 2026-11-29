// Nexora Books — pm2 service definition.
//
// cwd is the `current` symlink, never a release directory: `pm2 reload`
// re-spawns from this path string, so flipping the symlink is what changes the
// running code. That is the whole zero-downtime trick on a single box.
//
// One instance only. better-sqlite3 opens data/nexora.db in WAL mode from this
// process, so two instances (cluster mode) would fight over the same file.
module.exports = {
  apps: [
    {
      name: 'nexora',
      cwd: '/home/ubuntu/nexora/current',
      // Called directly, with an explicit bind address. Verified against
      // node_modules/next/dist/bin/next: `-H, --hostname` defaults to
      // 0.0.0.0 and PORT is the only option with an env fallback —
      // process.env.HOSTNAME is NOT read, so setting it would have left the
      // app on a public interface with only the cloud firewall in front.
      // interpreter:'none' makes pm2 exec node itself, so signals reach Next
      // without an npm-shim layer in between.
      script: 'node',
      args: 'node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000',
      interpreter: 'none',
      instances: 1,
      exec_mode: 'fork',

      env: {
        // NODE_ENV=production is what makes the session cookie secure:true
        // (src/lib/server/session.ts:158).
        NODE_ENV: 'production',
      },

      // Give SQLite a chance to checkpoint and close on reload/restart.
      wait_ready: false,
      kill_timeout: 10000,
      listen_timeout: 15000,
      restart_delay: 2000,
      max_restarts: 10,
      min_uptime: '10s',

      // A 2 GB plan has room for roughly this much after the OS and nginx.
      max_memory_restart: '700M',

      error_file: '/home/ubuntu/nexora/logs/app-error.log',
      out_file: '/home/ubuntu/nexora/logs/app-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
    },
  ],
};
