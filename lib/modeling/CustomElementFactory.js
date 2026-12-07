import { assign, map, pick } from "min-dash";
import { getBusinessObject, isAny } from "../util/Util";
import { MODELER_PREFIX, MODELER_DI_PREFIX } from "../util/constants";
import { normalizeMultiplicities } from "./MultiplicityUtil";

export default class CustomElementFactory {
  constructor(moddle) {
    this._moddle = moddle;
  }

  _needsId(element) {
    return isAny(element, [`${MODELER_PREFIX}:ModelElement`]);
  }

  _ensureId(element) {
    if (!element.id && this._needsId(element)) {
      const prefix = (element.$type || "").replace(/^[^:]*:/g, "") + "_";
      element.id = this._moddle.ids.nextPrefixed(prefix, element);
    } else if (this._moddle.ids.assigned(element.id)) {
      throw new Error(
        'Cannot create element, id "' + element.id + '" already exists',
      );
    }
  }

  create(elementType, attrs) {
    const element = this._moddle.create(elementType, attrs || {});

    // New associations get the default multiplicities (generalizations get none)
    if (elementType === `${MODELER_PREFIX}:Association`) {
      normalizeMultiplicities(element);
    }

    this._ensureId(element);
    return element;
  }

  /**
   * Picks the attributes that are properties of the given model type.
   * Diagram-level attributes (type, x, y, ...) must not end up in the model,
   * where moddle would keep and serialize them as unknown attributes.
   */
  getModelAttributes(elementType, attrs) {
    const descriptor = this._moddle.getType(elementType).prototype.$descriptor;
    return pick(
      attrs || {},
      descriptor.properties.map((property) => property.name),
    );
  }

  createDiBounds(bounds) {
    return this.create("dc:Bounds", bounds);
  }

  /**
   * @param {string} [labelAttribute] the attribute of the model element that the label shows
   * @param {Object} [bounds]
   */
  createDiLabel(labelAttribute, bounds) {
    const attrs = {
      bounds: this.createDiBounds(
        bounds && pick(bounds, ["x", "y", "width", "height"]),
      ),
    };

    if (labelAttribute) {
      attrs.labelAttribute = labelAttribute;
    }

    return this.create(`${MODELER_DI_PREFIX}:DiagramLabel`, attrs);
  }

  createDiShape(businessObject, bounds, attrs) {
    return this.create(
      `${MODELER_DI_PREFIX}:DiagramShape`,
      assign(
        {
          modelElement: businessObject,
          bounds: this.createDiBounds(bounds),
        },
        attrs,
      ),
    );
  }

  createDiEdge(businessObject, waypoints, attrs) {
    return this.create(
      `${MODELER_DI_PREFIX}:DiagramEdge`,
      assign(
        {
          modelElement: businessObject,
        },
        attrs,
      ),
    );
  }

  createDiPlane(businessObject) {
    return this.create(`${MODELER_DI_PREFIX}:Plane`, {
      modelElement: businessObject,
    });
  }

  createDiWaypoints(waypoints) {
    const self = this;
    return map(waypoints, function (waypoint) {
      return self.createDiWaypoint(waypoint);
    });
  }

  createDiWaypoint(waypoint) {
    return this.create("dc:Point", pick(waypoint, ["x", "y"]));
  }

  defaultSizeForType(element) {
    if (
      isAny(element, [`${MODELER_PREFIX}:Class`]) &&
      getBusinessObject(element)?.expanded === false
    ) {
      return { width: 150, height: 50 };
    }
    return { width: 150, height: 90 };
  }
}

CustomElementFactory.$inject = ["moddle"];
