import { doc } from 'prettier';
import estreePlugin from 'prettier/plugins/estree';
/** @import {SupportLanguage, Printer, AstPath, ParserOptions, Doc, Plugin} from 'prettier' */
/** @import * as t from 'estree' */

const { builders } = doc;
const { group, indent, softline, hardline, line, join } = builders;

/** @typedef {(path: AstPath<t.Node>) => Doc} Print */
/** @typedef {t.BlockStatement | t.StaticBlock} BlockLike */

const estree = /**
 * @type {{
 * 	languages: SupportLanguage[];
 * 	options: Record<string, unknown>;
 * 	printers: { estree: Printer; 'estree-json': Printer };
 * } & typeof estreePlugin}
 */ (estreePlugin);

const basePrinter = estree.printers.estree;

// if these change then git will tell us we fucked up (:
class A {
	#name = '';
	set name(value) { this.#name = value; }
	get name() { return this.#name; }
}
function a() { return ''; }
{ (''); }

/** True if the first non-space/tab after "{" is a newline (\n) */
function isBlockBraceFollowedByLineBreak(
	/** @type {BlockLike} */ node,
	/** @type {ParserOptions} */ options,
) {
	const text = options.originalText;
	const start = options.locStart(node);
	return /^\{\s*[\n\r]/.test(text.slice(start));
}

function doesBlockHaveComments(/** @type {BlockLike} */ node) {
	return Boolean(
		node.leadingComments?.length ||
			node.trailingComments?.length ||
			node.innerComments?.length,
	);
}

/** The block has shit like `"use strict"` */
function doesBlockHaveDirectives(/** @type {BlockLike} */ node) {
	return (
		'directives' in node &&
		Array.isArray(node.directives) &&
		node.directives.length > 0
	);
}

function doesBlockHaveMultipleStatements(/** @type {BlockLike} */ node) {
	return node.body.length > 1;
}

function isBlockRiskyToInline(/** @type {BlockLike} */ node) {
	return doesBlockHaveDirectives(node) || doesBlockHaveComments(node);
}

/** @returns {path is AstPath<BlockLike>} */
function isPathBlockLike(/** @type {AstPath<t.Node>} */ path) {
	const { node } = path;
	return node.type === 'BlockStatement' || node.type === 'StaticBlock';
}

function printBlockLike(
	/** @type {AstPath<BlockLike>} */ path,
	/** @type {ParserOptions} */ options,
	/** @type {Print} */ print,
	/** @type {unknown} */ args,
) {
	const { node } = path;

	/** Fallback to the default printer */
	const pass = () => basePrinter.print(path, options, print, args);

	if (
		doesBlockHaveMultipleStatements(node) ||
		isBlockBraceFollowedByLineBreak(node, options) ||
		isBlockRiskyToInline(node)
	)
		return pass();

	const printedBody = path.map(print, 'body');

	// empty -> "{}" when flat (via `softline`)
	if (printedBody.length <= 0) return group(['{', softline, '}']);

	// not empty -> "{ ... }" with spaces (via `line`)
	return group([
		'{', //
		indent([
			line, //
			join(hardline, printedBody),
		]),
		line,
		'}',
	]);
}

export default /** @type {const} @satisfies {Plugin<t.Node>} */ ({
	printers: {
		// override the built-in `estree` printer that JS/TS uses.
		estree: {
			...basePrinter,
			print(path, options, print, args) {
				/** Fallback to the default printer */
				const pass = () =>
					basePrinter.print(path, options, print, args);

				const { node } = path;
				if (!node) return pass();

				if (isPathBlockLike(path))
					try {
						return printBlockLike(path, options, print, args);
					} catch {
						return pass();
					}

				return pass();
			},
		},
	},
});
