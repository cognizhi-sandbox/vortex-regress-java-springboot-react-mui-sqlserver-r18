// Stryker ignores the constant values inside a style prop (`sx`, `style`, `className`): a fixed
// style changes only how a page looks, which no unit test can observe, so its mutants would count
// as survivors against the project's mutation floor without saying anything about its tests. Only
// constants are ignored: `sx={{ display: open ? "block" : "none" }}` still has its condition
// mutated, since a test can see what a state shows. Text, routes and logic are still mutated.
// Ignored mutants are reported as Ignored and are not scored.
const STYLE_PROPS = new Set(["sx", "style", "className"]);

// A value is constant when nothing in it is computed: a string, a number, a template with no
// expressions, or an object or array of constants. Logic is never constant, so a condition, a
// comparison or a call inside a style prop is still mutated.
function isConstant(node) {
  switch (node.type) {
    case "StringLiteral":
    case "NumericLiteral":
      return true;
    case "TemplateLiteral":
      return node.expressions.length === 0;
    case "ObjectExpression":
      return node.properties.every(
        (p) => p.type === "ObjectProperty" && !p.computed && isConstant(p.value),
      );
    case "ArrayExpression":
      return node.elements.every((e) => e !== null && isConstant(e));
    default:
      return false;
  }
}

function inStyle(path) {
  return Boolean(path.findParent((p) => p.isJSXAttribute() && STYLE_PROPS.has(p.node.name.name)));
}

export const strykerPlugins = [
  {
    kind: "Ignore",
    name: "presentation",
    value: {
      shouldIgnore(path) {
        // An operand of a comparison is logic, even inside a style prop.
        const compared = path.parentPath?.isBinaryExpression() ?? false;
        if (!compared && isConstant(path.node) && inStyle(path)) {
          return "A constant style value is presentation, which unit tests cannot observe.";
        }
        return undefined;
      },
    },
  },
];
