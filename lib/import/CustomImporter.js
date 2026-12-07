import { assign, pick } from "min-dash";
import { is, elementToString } from "../util/Util";
import {
  buildAssociationLabelId,
  getDiLabel,
  getDiLabels,
  requiresExternalLabel,
  DEFAULT_LABEL_SIZE,
} from "../modeling/LabelUtil";
import { getMid } from "diagram-js/lib/layout/LayoutUtil";
import {
  DIAGRAM_FORMAT_VERSION,
  MODELER_PREFIX,
  MODELER_DI_PREFIX,
} from "../util/constants";
import { getAssociationLabelCenterPosition } from "../modeling/behavior/util/LabelLayoutUtil";
import {
  hasMultiplicities,
  MULTIPLICITY_ATTRIBUTES,
  normalizeMultiplicities,
} from "../modeling/MultiplicityUtil";
import { computeClassHeight, isExpandedClass } from "../draw/RendererUtil";

const NAME_ATTRIBUTE = "name";

function elementData(semantic, attrs) {
  return assign(
    {
      id: semantic.id,
      type: semantic.$type,
      businessObject: semantic,
    },
    attrs,
  );
}

function notYetDrawn(translate, semantic, refSemantic, property) {
  return new Error(
    translate(
      "element {element} referenced by {referenced}#{property} not yet drawn",
      {
        element: elementToString(refSemantic),
        referenced: elementToString(semantic),
        property: property,
      },
    ),
  );
}

/**
 * An importer that adds diagram elements to the canvas
 *
 * @param {EventBus} eventBus
 * @param {Canvas} canvas
 * @param {ElementFactory} elementFactory
 * @param {ElementRegistry} elementRegistry
 * @param {Function} translate
 * @param {TextRenderer} textRenderer
 * @param {Moddle} moddle
 */
export default class CustomImporter {
  constructor(
    eventBus,
    canvas,
    elementFactory,
    elementRegistry,
    translate,
    textRenderer,
    moddle,
  ) {
    this._eventBus = eventBus;
    this._canvas = canvas;
    this._elementFactory = elementFactory;
    this._elementRegistry = elementRegistry;
    this._translate = translate;
    this._textRenderer = textRenderer;
    this._moddle = moddle;

    // Whether the imported file stores label positions in the format of version 1
    this._legacyLabels = false;
  }
  /**
   * Add model element (semantic) to the canvas onto the
   * specified parent shape.
   */
  add(semantic, parentElement) {
    const di = semantic.di;
    let element;
    const translate = this._translate;
    let hidden;
    let parentIndex;

    // Earlier versions stored the diagram-js type as a stray attribute; drop it so it is not saved again
    if (semantic.$attrs && semantic.$attrs.type === semantic.$type) {
      delete semantic.$attrs.type;
    }

    // ROOT ELEMENT
    // handle the special case that we deal with an
    // invisible root element
    if (is(di, `${MODELER_DI_PREFIX}:Plane`)) {
      // add a virtual element (not being drawn)
      element = this._elementFactory.createRoot(elementData(semantic));
      this._canvas.setRootElement(element);

      // Files without a format version store at most one label position per element.
      // The diagram is converted while importing, and saved in the current format.
      const diagram = di.$parent;
      this._legacyLabels = !(
        diagram && diagram.get("formatVersion") >= DIAGRAM_FORMAT_VERSION
      );

      if (diagram) {
        diagram.set("formatVersion", DIAGRAM_FORMAT_VERSION);
      }
    }

    // SHAPE
    else if (is(di, `${MODELER_DI_PREFIX}:DiagramShape`)) {
      const isFrame = isFrameElement(semantic);
      hidden =
        parentElement && (parentElement.hidden || parentElement.collapsed);
      const bounds = semantic.di.bounds;

      // The height of expanded classes is derived from their content.
      // Correct outdated stored heights (also in the DI, so they are saved correctly).
      if (isExpandedClass(semantic)) {
        bounds.height = computeClassHeight(
          semantic,
          this._textRenderer,
          Math.round(bounds.width),
        );
      }

      element = this._elementFactory.createShape(
        elementData(semantic, {
          hidden: hidden,
          x: Math.round(bounds.x),
          y: Math.round(bounds.y),
          width: Math.round(bounds.width),
          height: Math.round(bounds.height),
          isFrame: isFrame,
        }),
      );

      this._canvas.addShape(element, parentElement, parentIndex);
    }

    // CONNECTION
    else if (is(di, `${MODELER_DI_PREFIX}:DiagramEdge`)) {
      const source = this._getSource(semantic);
      const target = this._getTarget(semantic);

      hidden =
        parentElement && (parentElement.hidden || parentElement.collapsed);

      element = this._elementFactory.createConnection(
        elementData(semantic, {
          hidden: hidden,
          source: source,
          target: target,
          waypoints: getWaypoints(semantic, source, target),
        }),
      );

      this._canvas.addConnection(element, parentElement, 0);
    } else {
      throw new Error(
        translate("unknown di {di} for element {semantic}", {
          di: elementToString(di),
          semantic: elementToString(semantic),
        }),
      );
    }

    // (optional) LABELS
    if (
      requiresExternalLabel(semantic) &&
      is(semantic, `${MODELER_PREFIX}:Association`)
    ) {
      this.addAssociationLabels(semantic, element);
    }

    this._eventBus.fire("diagramElement.added", { element: element });

    return element;
  }

  /**
   * Adds the external labels of an association: its name, if it has one, and its
   * multiplicities, unless it is a generalization or their labels were removed.
   * Also brings the multiplicities in line with the rules in MultiplicityUtil.
   */
  addAssociationLabels(semantic, element) {
    const di = semantic.di;

    let multiplicityLabels;

    if (this._legacyLabels) {
      // Version 1 stored at most one, untagged label position, which was used for the name.
      // Multiplicity labels were shown for the multiplicities that had a value.
      getDiLabels(di).forEach((diLabel) => {
        if (!diLabel.labelAttribute) {
          diLabel.set("labelAttribute", NAME_ATTRIBUTE);
        }
      });

      multiplicityLabels = MULTIPLICITY_ATTRIBUTES.filter((attribute) =>
        semantic.get(attribute),
      );
    } else {
      // Each shown label has its own position, multiplicity labels without one were removed
      multiplicityLabels = MULTIPLICITY_ATTRIBUTES.filter((attribute) =>
        getDiLabel(di, attribute),
      );
    }

    if (!hasMultiplicities(semantic.get("associationType"))) {
      multiplicityLabels = [];
    }

    const shownLabels = [
      ...multiplicityLabels,
      ...(semantic.get(NAME_ATTRIBUTE) ? [NAME_ATTRIBUTE] : []),
    ];

    normalizeMultiplicities(semantic);

    // Keep exactly one DI label per shown label, with the label's actual bounds
    const diLabels = shownLabels.map((labelAttribute) => {
      const diLabel =
        getDiLabel(di, labelAttribute) || this._createDiLabel(labelAttribute);
      const label = this.addLabel(semantic, element, labelAttribute, diLabel);

      diLabel.$parent = di;
      diLabel.set(
        "bounds",
        this._moddle.create(
          "dc:Bounds",
          pick(label, ["x", "y", "width", "height"]),
        ),
      );

      return diLabel;
    });

    di.set("label", diLabels);
  }

  /**
   * Adds the external label of an element that shows the given attribute,
   * at its stored position if there is one.
   */
  addLabel(semantic, element, labelAttribute, diLabel) {
    const text = semantic.get(labelAttribute);
    let bounds;

    if (diLabel && diLabel.bounds) {
      // fit the stored bounds to the actual layouted text
      bounds = this._textRenderer.getExternalLabelBounds(diLabel.bounds, text);
    } else {
      const size = this._textRenderer.getExternalLabelBounds(
        DEFAULT_LABEL_SIZE,
        text,
      );
      const center = getAssociationLabelCenterPosition(element, labelAttribute);

      bounds = {
        x: center.x - size.width / 2,
        y: center.y - size.height / 2,
        width: size.width,
        height: size.height,
      };
    }

    const label = this._elementFactory.createLabel(
      elementData(semantic, {
        id: buildAssociationLabelId(semantic.id, labelAttribute),
        labelTarget: element,
        labelAttribute: labelAttribute,
        type: "label",
        hidden: element.hidden || false,
        x: Math.round(bounds.x),
        y: Math.round(bounds.y),
        width: Math.round(bounds.width),
        height: Math.round(bounds.height),
      }),
    );

    return this._canvas.addShape(label, element.parent);
  }

  _createDiLabel(labelAttribute) {
    return this._moddle.create(`${MODELER_DI_PREFIX}:DiagramLabel`, {
      labelAttribute,
    });
  }

  /**
   * Return the drawn connection end based on the given side.
   *
   * @throws {Error} if the end is not yet drawn
   */
  _getEnd(semantic, side) {
    const refSemantic = semantic[side];
    const element = refSemantic && this._getElement(refSemantic);

    if (element) {
      return element;
    }

    if (refSemantic) {
      throw notYetDrawn(this._translate, semantic, refSemantic, side + "Ref");
    } else {
      throw new Error(
        this._translate("{semantic}#{side} Ref not specified", {
          semantic: elementToString(semantic),
          side: side,
        }),
      );
    }
  }

  _getSource(semantic) {
    return this._getEnd(semantic, "source");
  }

  _getTarget(semantic) {
    return this._getEnd(semantic, "target");
  }

  _getElement(semantic) {
    return this._elementRegistry.get(semantic.id);
  }
}

CustomImporter.$inject = [
  "eventBus",
  "canvas",
  "elementFactory",
  "elementRegistry",
  "translate",
  "textRenderer",
  "moddle",
];

// helpers //////////

function getWaypoints(bo, source, target) {
  const waypoints = bo.di.waypoint;

  if (!waypoints || waypoints.length < 2) {
    return [getMid(source), getMid(target)];
  }

  return waypoints.map(function (p) {
    return { x: p.x, y: p.y };
  });
}

// Might become relevant if we include hierarchical elements
function isFrameElement(semantic) {
  return false;
}
