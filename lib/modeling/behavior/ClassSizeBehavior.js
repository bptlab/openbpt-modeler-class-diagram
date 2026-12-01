import { assign } from "min-dash";
import CommandInterceptor from "diagram-js/lib/command/CommandInterceptor";
import { computeClassHeight, isExpandedClass } from "../../draw/RendererUtil";

/**
 * Keeps the height of expanded classes in sync with their content (name and attributes).
 *
 * The height is applied via the command stack (shape.resize), so that connected
 * associations are layouted again, the DI bounds are updated, and the change is
 * undone together with the command that caused it.
 */
export default class ClassSizeBehavior extends CommandInterceptor {
  constructor(eventBus, modeling, textRenderer) {
    super(eventBus);

    this._modeling = modeling;
    this._textRenderer = textRenderer;

    // Maintain a reference to the original this object
    const self = this;

    // The height of an expanded class always fits its content; only the width
    // can be changed by resizing. The top edge of the class stays in place.
    this.preExecute("shape.resize", function (event) {
      const context = event.context;
      const shape = context.shape;
      const newBounds = context.newBounds;

      if (!isExpandedClass(shape)) {
        return;
      }

      context.newBounds = assign({}, newBounds, {
        y: shape.y,
        height: computeClassHeight(shape, textRenderer, newBounds.width),
      });
    });

    // Adapt the height whenever the content of a class may have changed
    this.postExecute(
      ["element.updateProperties", "element.updateLabel"],
      function (event) {
        self.fitToContent(event.context.element);
      },
    );

    // Adapt the height of newly created (e.g., pasted) classes
    this.postExecute("shape.create", function (event) {
      self.fitToContent(event.context.shape);
    });
  }

  fitToContent(shape) {
    if (!isExpandedClass(shape)) {
      return;
    }

    const height = computeClassHeight(shape, this._textRenderer);

    if (height === shape.height) {
      return;
    }

    this._modeling.resizeShape(shape, {
      x: shape.x,
      y: shape.y,
      width: shape.width,
      height,
    });
  }
}

ClassSizeBehavior.$inject = ["eventBus", "modeling", "textRenderer"];
