// Jest settings for the React app (Week 5 tooling)
export default {
  testEnvironment: 'jsdom',                                       // a pretend browser page
  setupFiles: ['<rootDir>/test/textEncoder.js'],                  // add TextEncoder before tests load (Week 8)
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],                // load extra checks before each test file
  moduleNameMapper: {
    '\\.css$': '<rootDir>/test/styleMock.js',      // CSS imports → empty stand-in
    '^(\\.{1,2}/)+(utils/)?env$': '<rootDir>/test/envMock.js', // src/utils/env.js → fake key (Week 8: Jest can't read import.meta)
  },
  // Week 11: coverage (npm run test:coverage). Measures all app code, not only the files a test happens to import.
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    '!src/**/*.test.{js,jsx}',
    '!src/main.jsx',     // only starts React in the real browser; nothing to test on its own
    '!src/utils/env.js', // tests always use test/envMock.js instead, so this file never runs in Jest
  ],
  coverageReporters: ['text', 'text-summary', 'html'],
  // Fail the coverage run if components drop below the Week 11 target of 70% lines
  coverageThreshold: {
    './src/components/': { lines: 70 },
  },
};
