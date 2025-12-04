const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Building NestJS application...');

try {
  // Use the TypeScript compiler directly
  console.log('Compiling TypeScript files...');
  execSync('node node_modules/typescript/bin/tsc', {
    stdio: 'inherit',
    cwd: __dirname,
  });

  console.log('Build completed successfully!');
  console.log('You can now run: node dist/main.js');
} catch (error) {
  console.error('Build failed:', error.message);
  process.exit(1);
}
