import { query as domQuery } from "min-dom";
import BaseRenderer from "diagram-js/lib/draw/BaseRenderer";
import {
  append as svgAppend,
  attr as svgAttr,
  create as svgCreate,
  classes as svgClasses,
} from "tiny-svg";
import { assign, isObject } from "min-dash";
import { componentsToPath, createLine } from "diagram-js/lib/util/RenderUtil";
import { isConnection } from "diagram-js/lib/util/ModelUtil";
import Ids from "ids";

import { getLabel } from "../modeling/LabelUtil";
import {
  getFillColor,
  getStrokeColor,
  getTitleLabelOptions,
  getAttributeLabelOptions,
  getAttributesLabelString,
  CLASS_LABEL_PADDING,
} from "./RendererUtil";
import { ASSOCIATION_TYPES, MODELER_PREFIX } from "../util/constants";

const RENDERER_IDS = new Ids();

export default class CustomRenderer extends BaseRenderer {
  constructor(eventBus, styles, canvas, textRenderer) {
    super(eventBus, 2000);

    this._styles = styles;
    this._canvas = canvas;
    this._textRenderer = textRenderer;
    this._markers = {};
    this._rendererId = RENDERER_IDS.next();
    this._defaultLineStyle = {
      strokeLinejoin: "round",
      strokeWidth: 2,
      stroke: "black",
    };
  }

  canRender(element) {
    return true;
  }

  // CustomModelerTodo: Implement the rendering of the different shapes.
  drawShape(parentGfx, element, attrs = {}) {
    if (element.type === `${MODELER_PREFIX}:Class`) {
      return this.drawClass(parentGfx, element, attrs);
    } else if (element.type === `${MODELER_PREFIX}:Association`) {
      return this.drawAssociation(parentGfx, element);
    } else if (
      element.type === `${MODELER_PREFIX}:AssociationClassConnection`
    ) {
      return this.drawAssociationClassConnection(parentGfx, element);
    } else if (element.type === "label") {
      return this.renderExternalLabel(parentGfx, element);
    }
  }

  drawConnection(parentGfx, element) {
    return this.drawShape(parentGfx, element);
  }

  drawClass = function (parentGfx, element, attrs) {
    const defaultFillColor = "white";
    const defaultStrokeColor = "black";
    const HIGH_FILL_OPACITY = 0.35;

    // Note: The height of expanded classes is kept in sync with their content by the ClassSizeBehavior.
    // Do not modify the element's bounds here, as rendering happens outside of the command stack.
    const labelPadding = CLASS_LABEL_PADDING;

    const shape = this.drawRect(
      parentGfx,
      element.width,
      element.height,
      0,
      assign(
        {
          fill: getFillColor(element, defaultFillColor),
          fillOpacity: HIGH_FILL_OPACITY,
          stroke: getStrokeColor(element, defaultStrokeColor),
        },
        attrs,
      ),
    );

    if (element.businessObject.expanded) {
      const titleSectionEnd = this.renderTitleSection(
        parentGfx,
        element,
        labelPadding,
      );

      this.renderAttributeSection(parentGfx, element, titleSectionEnd);
    } else {
      this.renderLabel(parentGfx, getLabel(element), {
        box: element,
        padding: labelPadding,
        align: "center-middle",
        style: {
          fill: element.color === "black" ? "white" : "black",
        },
      });
    }

    return shape;
  };

  drawRect = function (parentGfx, width, height, r, offset, attrs) {
    if (isObject(offset)) {
      attrs = offset;
      offset = 0;
    }
    offset = offset || 0;

    const defaultRectStyle = {
      stroke: "black",
      strokeWidth: 2,
      fill: "white",
    };
    // Compute final style; default style only used if respective attribute not set in attrs
    const rectStyle = this._styles.computeStyle(attrs, defaultRectStyle);

    const rect = svgCreate("rect");
    svgAttr(rect, {
      x: offset,
      y: offset,
      width: width - offset * 2,
      height: height - offset * 2,
      rx: r,
      ry: r,
    });
    svgAttr(rect, rectStyle);

    svgAppend(parentGfx, rect);

    return rect;
  };

  renderTitleSection = function (parentGfx, element, padding) {
    const text = getLabel(element);
    let dividerY = 30; // Default divider position

    if (text) {
      const label = this.renderLabel(
        parentGfx,
        text || "",
        getTitleLabelOptions(element, padding),
      );

      // Keep title at top; no extra translate needed for top positioning
      svgAttr(label, { transform: `translate(0, 0)` });

      dividerY = label.getBBox().height + padding * 2;
    }

    this.addDivider(parentGfx, element, dividerY);
    element.dividerY = dividerY;

    // Return y position where divider ends
    return dividerY + this._defaultLineStyle.strokeWidth;
  };

  addDivider = function (parentGfx, element, y) {
    const waypoints = [
      { x: 0, y },
      { x: element.width, y },
    ];

    this.drawLine(parentGfx, waypoints, {
      stroke: getStrokeColor(element, this._defaultLineStyle.stroke),
    });
  };

  drawLine = function (parentGfx, waypoints, attrs) {
    const lineStyle = this._styles.computeStyle(attrs, this._defaultLineStyle);
    const line = createLine(waypoints, lineStyle);

    svgAppend(parentGfx, line);

    return line;
  };

  renderAttributeSection = function (parentGfx, element, offsetY) {
    const businessObject = element.businessObject;
    if (businessObject.attributes && businessObject.attributes.length > 0) {
      const text = getAttributesLabelString(businessObject.attributes);

      const label = this.renderLabel(
        parentGfx,
        text || "",
        getAttributeLabelOptions(element, 5),
      );

      // translate attribute label to start below divider
      svgAttr(label, { transform: `translate(0, ${offsetY})` });
    }
  };

  drawAssociationClassConnection = function (parentGfx, element) {
    const attrs = this._styles.computeStyle(
      {
        strokeDasharray: "8, 5",
        stroke: getStrokeColor(element, this._defaultLineStyle.stroke),
      },
      ["no-fill"],
      this._defaultLineStyle,
    );

    const connection = svgCreate("path");
    svgAttr(connection, { d: this.getPathDataFromConnection(element) });
    svgAttr(connection, attrs);

    svgAppend(parentGfx, connection);

    return connection;
  };

  drawAssociation = function (parentGfx, element) {
    const associationType = element.businessObject.associationType;
    const pathData = this.getPathDataFromConnection(element);
    let attrs;
    if (associationType === "standard") {
      attrs = this._styles.computeStyle(
        {},
        ["no-fill"],
        this._defaultLineStyle,
      );
    } else {
      let markerEnd;
      if (associationType === ASSOCIATION_TYPES.GENERALIZATION) {
        markerEnd = this.marker("generalization-end", "white", "black");
      } else if (associationType === ASSOCIATION_TYPES.COMPOSITION) {
        markerEnd = this.marker("composition-end", "black", "black");
      } else if (associationType === ASSOCIATION_TYPES.AGGREGATION) {
        markerEnd = this.marker("aggregation-end", "white", "black");
      }
      attrs = this._styles.computeStyle(
        {
          markerEnd,
        },
        ["no-fill"],
        this._defaultLineStyle,
      );
    }

    const association = svgCreate("path");
    svgAttr(association, { d: pathData });
    svgAttr(association, attrs);

    svgAppend(parentGfx, association);

    return association;
  };

  getPathDataFromConnection(connection) {
    const waypoints = connection.waypoints;
    let pathData = "m  " + waypoints[0].x + "," + waypoints[0].y;

    for (let i = 1; i < waypoints.length; i++) {
      pathData += "L" + waypoints[i].x + "," + waypoints[i].y + " ";
    }
    return pathData;
  }

  marker(type, fill, stroke) {
    const id =
      type +
      "-" +
      colorEscape(fill) +
      "-" +
      colorEscape(stroke) +
      "-" +
      this._rendererId;

    if (!this._markers[id]) {
      this.createMarker(id, type, fill, stroke);
    }

    return "url(#" + id + ")";
  }

  createMarker(id, type, fill, stroke) {
    let marker;
    if (type === "generalization-end") {
      marker = svgCreate("path", {
        d: "M 1 5 L 11 10 L 1 15 Z",
        fill,
        stroke,
        strokeLinecap: "round",
      });
    } else if (type === "composition-end") {
      marker = svgCreate("path", {
        d: "M 1 10 L 6 13 L 11 10 L 6 7 Z",
        fill,
        stroke,
        strokeLinecap: "round",
      });
    } else if (type === "aggregation-end") {
      marker = svgCreate("path", {
        d: "M 1 10 L 6 13 L 11 10 L 6 7 Z",
        fill,
        stroke,
        strokeLinecap: "round",
      });
    }
    if (marker) {
      this.addMarker(id, {
        element: marker,
        ref: { x: 11.75, y: 10 },
        scale: 1,
      });
    }
  }

  addMarker(id, options) {
    const { ref = { x: 0, y: 0 }, scale = 1, element } = options;

    const marker = svgCreate("marker", {
      id,
      viewBox: "0 0 20 20",
      refX: ref.x,
      refY: ref.y,
      markerWidth: 20 * scale,
      markerHeight: 20 * scale,
      orient: "auto",
    });
    svgAppend(marker, element);

    let defs = domQuery("defs", this._canvas._svg);

    if (!defs) {
      defs = svgCreate("defs");
      svgAppend(this._canvas._svg, defs);
    }

    svgAppend(defs, marker);

    this._markers[id] = marker;
  }

  renderLabel(parentGfx, label, attrs = {}) {
    // Why?
    attrs = assign(
      {
        size: {
          width: 100,
        },
      },
      attrs,
    );

    // A label without text (e.g., an unknown label attribute) renders empty instead of failing,
    // since an error during rendering would leave the command stack in a broken state
    const text = this._textRenderer.createText(label || "", attrs);

    svgClasses(text).add("djs-label");

    svgAppend(parentGfx, text);

    return text;
  }

  renderExternalLabel = function (parentGfx, element, attrs = {}) {
    const box = {
      width: 90,
      height: 30,
      x: element.width / 2 + element.x,
      y: element.height / 2 + element.y,
    };

    return this.renderLabel(parentGfx, getLabel(element), {
      box: box,
      fitBox: true,
      style: assign({}, this._textRenderer.getExternalStyle(), {
        fill: "black",
      }),
    });
  };

  // The outline of an element, used, e.g., to crop connections at the element's border.
  // Connections can be the source of other connections (association class connections start at
  // an association), so their outline is the line itself.
  getShapePath(element) {
    if (isConnection(element)) {
      return getWaypointsPath(element.waypoints);
    }

    return getRectPath(element.x, element.y, element.width, element.height);
  }
}

CustomRenderer.$inject = ["eventBus", "styles", "canvas", "textRenderer"];

// helpers
function colorEscape(colorString) {
  // only allow characters and numbers
  return colorString.replace(/[^0-9a-zA-z]+/g, "_");
}

// The following functions return the svg path for the respective shapes.
// For further details, see https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorial/Paths
function getRectPath(x, y, width, height) {
  return componentsToPath([
    ["M", x, y],
    ["h", width],
    ["v", height],
    ["h", -width],
    ["z"],
  ]);
}

function getWaypointsPath(waypoints) {
  return componentsToPath(
    waypoints.map((point, i) => [i === 0 ? "M" : "L", point.x, point.y]),
  );
}
