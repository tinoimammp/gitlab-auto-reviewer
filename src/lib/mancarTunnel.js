const { spawn } = require('child_process');
const logger = require('./logger');

const URL_TIMEOUT_MS = 20000;

// Starts `mancar http <port>` and returns a promise of its public URL (or
// null if it didn't come up). With `subdomain` (e.g. "review"), the URL is
// https://review.<your mancar domain> and stays the same across restarts.
// Without it we pass --random: with neither flag mancar asks interactively,
// which would hang here since there's no terminal.
function startMancarTunnel(port, subdomain) {
  const args = ['http', String(port), '--log', 'errors'];
  args.push(...(subdomain ? ['--subdomain', subdomain] : ['--random']));

  const proc = spawn('mancar', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  process.on('exit', () => {
    proc.kill();
  });

  return new Promise((resolve) => {
    let resolved = false;
    const done = (url) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      resolve(url);
    };

    const timer = setTimeout(() => {
      logger.error(`Couldn't get the mancar URL: no tunnel after ${URL_TIMEOUT_MS / 1000}s`);
      done(null);
    }, URL_TIMEOUT_MS);

    proc.on('error', (err) => {
      logger.error(`Failed to run mancar — make sure the CLI is installed and logged in (mancar login <server>): ${err.message}`);
      done(null);
    });

    proc.on('exit', (code) => {
      if (!resolved) logger.error(`mancar exited (code ${code}) before the tunnel was ready`);
      done(null);
    });

    // mancar prints "Forwarding:" followed by the public URL on its own line.
    proc.stdout.on('data', (chunk) => {
      const match = chunk.toString().match(/^(https?:\/\/\S+)\s*$/m);
      if (match && !resolved) {
        logger.info(`mancar tunnel ready: ${match[1]}`);
        done(match[1]);
      }
    });

    proc.stderr.on('data', (chunk) => {
      logger.error(`[mancar] ${chunk.toString().trim()}`);
    });
  });
}

module.exports = { startMancarTunnel };
