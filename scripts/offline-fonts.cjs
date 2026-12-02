// Verification-only font fixture: no Google fetch. Not used by normal builds.
module.exports = new Proxy({}, { get: (_, url) => {
  if (typeof url !== 'string' || !url.startsWith('https://fonts.googleapis.com/')) return undefined;
  const family = new URL(url).searchParams.get('family').split(':')[0];
  if (!['Geist', 'Geist Mono'].includes(family)) throw new Error('Unexpected offline font fixture');
  return `@font-face { font-family: '${family}'; font-style: normal; font-weight: 100 900; src: local('Arial'); }`;
} });
