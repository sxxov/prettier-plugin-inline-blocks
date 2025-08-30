module.exports = {
	trailingComma: 'all',
	useTabs: true,
	tabWidth: 4,
	singleQuote: true,
	jsxSingleQuote: true,
	endOfLine: 'lf',
	singleAttributePerLine: true,
	experimentalTernaries: true,
	plugins: [
		'prettier-plugin-jsdoc',
		'./index.js',
	],
};
