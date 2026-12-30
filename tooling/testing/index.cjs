function suite(kind) {
  return {
    testEnvironment: 'node',
    testMatch: ['<rootDir>/**/*.' + kind + '.ts'],
    transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }] },
    reporters: process.env.CI ? ['default', require.resolve('jest-junit')] : ['default'],
  };
}
module.exports = { unit: () => suite('spec'), integration: () => suite('integration') };
