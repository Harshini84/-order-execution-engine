module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    '^.+\\.ts?$': ['ts-jest', {
      tsconfig: 'tsconfig.json'
    }]
  },
  // Force exit after tests finish to prevent hanging
  detectOpenHandles: true,
  forceExit: true,
};