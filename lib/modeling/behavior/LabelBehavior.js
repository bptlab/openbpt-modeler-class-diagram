import { assign, sortBy } from "min-dash";
import { getBusinessObject, is } from "../../util/Util";
import {
  getExternalLabelMid,
  existsExternalLabel,
  isLabel,
  requiresExternalLabel,
  getLabel,
  DEFAULT_LABEL_SIZE,
  buildAssociationLabelId,
  getExternalLabel,
  getLabelAttribute,
} from "../LabelUtil";
import {
  hasMultiplicities,
  isMultiplicityAttribute,
  MULTIPLICITY_ATTRIBUTES,
} from "../MultiplicityUtil";
import {
  getAssociationLabelCenterPosition,
  getLabelAdjustment,
} from "./util/LabelLayoutUtil";
import CommandInterceptor from "diagram-js/lib/command/CommandInterceptor";
import { getNewAttachPoint } from "diagram-js/lib/util/AttachUtil";
import { getMid, roundPoint } from "diagram-js/lib/layout/LayoutUtil";
import { delta } from "diagram-js/lib/util/PositionUtil";
import { getDistancePointLine, perpendicularFoot } from "./util/GeometricUtil";
import { MODELER_PREFIX } from "../../util/constants";

const NAME_PROPERTY = "name";

/**
 * A component that makes sure that external labels are added
 * together with respective elements and properly updated (DI wise)
 * during move.
 */
export default class LabelBehavior extends CommandInterceptor {
  constructor(eventBus, modeling, textRenderer) {
    super(eventBus);

    this._modeling = modeling;
    this._textRenderer = textRenderer;

    // Maintain a reference to the original this object
    const self = this;

    // update label if name property was updated
    this.postExecute("element.updateProperties", function (e) {
      const context = e.context;
      const element = context.element;
      const properties = context.properties;

      if (NAME_PROPERTY in properties) {
        modeling.updateLabel(element, properties[NAME_PROPERTY], undefined, {
          editedAttribute: NAME_PROPERTY,
        });
      }

      if (
        element.type !== `${MODELER_PREFIX}:Association` ||
        !("associationType" in properties)
      ) {
        return;
      }

      // The multiplicities themselves are updated by the MultiplicityBehavior
      const hadMultiplicities = hasMultiplicities(
        context.oldProperties.associationType,
      );
      const hasMultiplicitiesNow = hasMultiplicities(
        properties.associationType,
      );

      if (hadMultiplicities && !hasMultiplicitiesNow) {
        // Generalizations show no multiplicities
        MULTIPLICITY_ATTRIBUTES.forEach((labelAttribute) => {
          const label = getExternalLabel(element, labelAttribute);

          if (label) {
            modeling.removeShape(label, { unsetLabel: false });
          }
        });
      } else if (!hadMultiplicities && hasMultiplicitiesNow) {
        // Show the (default) multiplicities again. Switching between the other types
        // keeps the labels as they are, so labels removed by the user stay removed.
        MULTIPLICITY_ATTRIBUTES.forEach((labelAttribute) => {
          if (!getExternalLabel(element, labelAttribute)) {
            self.createAssociationLabel(element, labelAttribute);
          }
        });
      }
    });

    // create label shape after shape/connection was created
    this.postExecute(["shape.create", "connection.create"], function (e) {
      const context = e.context;
      const hints = context.hints || {};

      if (hints.createElementsBehavior === false) {
        return;
      }

      const element = context.shape || context.connection;
      const businessObject = element.businessObject;

      if (isLabel(element) || !requiresExternalLabel(element)) {
        return;
      }

      if (getLabel(element) && !is(element, `${MODELER_PREFIX}:Association`)) {
        const labelCenter = getExternalLabelMid(element);
        // we don't care about x and y
        const labelDimensions = textRenderer.getExternalLabelBounds(
          DEFAULT_LABEL_SIZE,
          getLabel(element),
        );

        modeling.createLabel(element, labelCenter, {
          id: businessObject.id + "_label",
          businessObject: businessObject,
          width: labelDimensions.width,
          height: labelDimensions.height,
        });
      }

      if (is(element, `${MODELER_PREFIX}:Association`)) {
        // Show the name if there is one, and the multiplicities unless it is a generalization
        const labelsToCreate = [
          ...(hasMultiplicities(businessObject.associationType)
            ? MULTIPLICITY_ATTRIBUTES
            : []),
          ...(businessObject.name ? [NAME_PROPERTY] : []),
        ];

        labelsToCreate.forEach((labelAttribute) => {
          self.createAssociationLabel(element, labelAttribute);
        });
      }
    });

    // update label after label shape was deleted
    this.postExecute("shape.delete", function (event) {
      const context = event.context;
      const labelTarget = context.labelTarget;
      const hints = context.hints || {};

      // check if label
      if (!labelTarget || hints.unsetLabel === false) {
        return;
      }

      if (is(labelTarget, `${MODELER_PREFIX}:Association`)) {
        const editedAttribute = getLabelAttribute(context.shape);

        // Multiplicities fall back to their default, see the MultiplicityBehavior
        if (isMultiplicityAttribute(editedAttribute)) {
          return;
        }

        // pass the changed attribute to the update call
        modeling.updateLabel(labelTarget, null, null, {
          removeShape: false,
          editedAttribute,
        });
      } else {
        modeling.updateLabel(labelTarget, null, null, { removeShape: false });
      }
    });

    this.postExecute(
      ["connection.layout", "connection.updateWaypoints"],
      function (event) {
        const context = event.context;
        const hints = context.hints || {};

        if (hints.labelBehavior === false) {
          return;
        }

        const connection = context.connection;

        for (let label of connection.labels) {
          // handle missing label as well as the case
          // that the label parent does not exist (yet),
          // because it is being pasted / created via multi element create
          //
          // Cf. https://github.com/bpmn-io/bpmn-js/pull/1227
          if (!label || !label.parent) {
            return;
          }
          const labelAdjustment = self.getVisibleLabelAdjustment(event, label);

          modeling.moveShape(label, labelAdjustment);
        }
      },
    );

    // keep label position on shape replace
    this.postExecute(["shape.replace"], function (event) {
      const context = event.context;
      const newShape = context.newShape;
      const oldShape = context.oldShape;

      const businessObject = getBusinessObject(newShape);

      if (
        businessObject &&
        requiresExternalLabel(businessObject) &&
        oldShape.label &&
        newShape.label
      ) {
        newShape.label.x = oldShape.label.x;
        newShape.label.y = oldShape.label.y;
      }
    });

    // move external label after resizing
    this.postExecute("shape.resize", function (event) {
      const context = event.context;
      const shape = context.shape;
      const newBounds = context.newBounds;
      const oldBounds = context.oldBounds;

      if (existsExternalLabel(shape)) {
        const label = shape.label;
        const labelMid = getMid(label);
        const edges = asEdges(oldBounds);

        // get nearest border point to label as reference point
        const referencePoint = getReferencePoint(labelMid, edges);

        const delta = getReferencePointDelta(
          referencePoint,
          oldBounds,
          newBounds,
        );

        modeling.moveShape(label, delta);
      }
    });
  }

  /**
   * Creates the external label of the given association that shows the given attribute,
   * at its default position.
   */
  createAssociationLabel(element, labelAttribute) {
    const businessObject = element.businessObject;

    const labelCenter = getAssociationLabelCenterPosition(
      element,
      labelAttribute,
    );

    const labelDimensions = this._textRenderer.getExternalLabelBounds(
      DEFAULT_LABEL_SIZE,
      getLabel(element, labelAttribute),
    );

    return this._modeling.createLabel(element, labelCenter, {
      id: buildAssociationLabelId(businessObject.id, labelAttribute),
      labelAttribute,
      businessObject,
      width: labelDimensions.width,
      height: labelDimensions.height,
    });
  }

  getVisibleLabelAdjustment(event, label) {
    const context = event.context;
    const connection = context.connection;
    const hints = assign({}, context.hints);
    const newWaypoints = context.newWaypoints || connection.waypoints;
    const oldWaypoints = context.oldWaypoints;

    if (typeof hints.startChanged === "undefined") {
      hints.startChanged = !!hints.connectionStart;
    }

    if (typeof hints.endChanged === "undefined") {
      hints.endChanged = !!hints.connectionEnd;
    }

    return getLabelAdjustment(label, newWaypoints, oldWaypoints, hints);
  }
}

LabelBehavior.$inject = ["eventBus", "modeling", "textRenderer"];

// helpers //////////////////////

/**
 * Calculates a reference point delta relative to a new position
 * of a certain element's bounds
 */
export function getReferencePointDelta(referencePoint, oldBounds, newBounds) {
  const newReferencePoint = getNewAttachPoint(
    referencePoint,
    oldBounds,
    newBounds,
  );
  return roundPoint(delta(newReferencePoint, referencePoint));
}

/**
 * Generates the nearest point (reference point) for a given point
 * onto given set of lines
 */
export function getReferencePoint(point, lines) {
  if (!lines.length) {
    return;
  }

  const nearestLine = getNearestLine(point, lines);
  return perpendicularFoot(point, nearestLine);
}

/**
 * Convert the given bounds to a lines array containing all edges
 */
export function asEdges(bounds) {
  return [
    [
      // top
      {
        x: bounds.x,
        y: bounds.y,
      },
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y,
      },
    ],
    [
      // right
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y,
      },
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y + (bounds.height || 0),
      },
    ],
    [
      // bottom
      {
        x: bounds.x,
        y: bounds.y + (bounds.height || 0),
      },
      {
        x: bounds.x + (bounds.width || 0),
        y: bounds.y + (bounds.height || 0),
      },
    ],
    [
      // left
      {
        x: bounds.x,
        y: bounds.y,
      },
      {
        x: bounds.x,
        y: bounds.y + (bounds.height || 0),
      },
    ],
  ];
}

/**
 * Returns the nearest line for a given point by distance
 */
function getNearestLine(point, lines) {
  const distances = lines.map(function (l) {
    return {
      line: l,
      distance: getDistancePointLine(point, l),
    };
  });

  const sorted = sortBy(distances, "distance");
  return sorted[0].line;
}
