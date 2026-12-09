import antlr4 from 'antlr4';
import SysMLv2Lexer from './generated/SysMLv2Lexer.js';
import SysMLv2ParserGenerated from './generated/SysMLv2Parser.js';

export class SysMLSyntaxError extends Error {
  constructor(diagnostics) {
    super(diagnostics.map(({ line, column, message }) => `Ligne ${line}, colonne ${column + 1} : ${message}`).join('\n'));
    this.name = 'SysMLSyntaxError';
    this.diagnostics = diagnostics;
  }
}

function toAst(node, ruleNames) {
  if (node.symbol) {
    return {
      type: 'token',
      text: node.symbol.text,
      line: node.symbol.line,
      column: node.symbol.column,
      children: []
    };
  }

  const children = [];
  for (let index = 0; index < node.getChildCount(); index += 1) {
    children.push(toAst(node.getChild(index), ruleNames));
  }

  return {
    type: ruleNames[node.ruleIndex] ?? 'unknown',
    text: children.map((child) => child.text).join(''),
    children
  };
}

class CollectingErrorListener extends antlr4.error.ErrorListener {
  constructor(diagnostics) {
    super();
    this.diagnostics = diagnostics;
  }

  syntaxError(_recognizer, _offendingSymbol, line, column, message) {
    this.diagnostics.push({ line, column, message });
  }
}

export default class SysMLParser {
  parse(source) {
    const diagnostics = [];
    const errorListener = new CollectingErrorListener(diagnostics);
    const input = antlr4.CharStreams.fromString(source);
    const lexer = new SysMLv2Lexer(input);
    lexer.removeErrorListeners();
    lexer.addErrorListener(errorListener);

    const tokens = new antlr4.CommonTokenStream(lexer);
    const parser = new SysMLv2ParserGenerated(tokens);
    parser.removeErrorListeners();
    parser.addErrorListener(errorListener);
    parser.buildParseTrees = true;

    const tree = parser.rootNamespace();
    if (diagnostics.length > 0) {
      throw new SysMLSyntaxError(diagnostics);
    }

    return toAst(tree, parser.ruleNames);
  }
}
