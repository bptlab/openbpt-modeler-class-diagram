import { assign } from "min-dash";
import { is } from "../util/Util";
import { MODELER_PREFIX, ASSOCIATION_TYPES } from "../util/constants";
import { isLabel } from "../modeling/LabelUtil";
import {
  canBeAssociationClass,
  canHaveAssociationClass,
} from "../modeling/AssociationClassUtil";
import generatedIcons from "../util/generated-icons";

// In the context pad provider, the actions available in the context menu when selecting an element are defined.
export default class CustomContextPadProvider {
  constructor(
    typedConnect,
    contextPad,
    modeling,
    elementFactory,
    create,
    autoPlace,
  ) {
    this._typedConnect = typedConnect;
    this._modeling = modeling;
    this._elementFactory = elementFactory;
    this._create = create;
    this._autoPlace = autoPlace;

    contextPad.registerProvider(this);
  }

  getContextPadEntries(element) {
    const typedConnect = this._typedConnect;
    const modeling = this._modeling;
    const elementFactory = this._elementFactory;
    const create = this._create;
    const autoPlace = this._autoPlace;

    function removeElement() {
      modeling.removeElements([element]);
    }

    // CustomModelerTodo: Define functions for all entries in the context pad of an element.
    // For example, creating and appending new model elements.
    // Each connect entry may only create one type of connection, so that, e.g., dropping
    // a new association on an association line does not create an association class connection.
    function startConnect(event, element, autoActivate) {
      typedConnect.start(
        event,
        element,
        `${MODELER_PREFIX}:Association`,
        autoActivate,
      );
    }

    function startConnectAssociationClass(event, element, autoActivate) {
      typedConnect.start(
        event,
        element,
        `${MODELER_PREFIX}:AssociationClassConnection`,
        autoActivate,
      );
    }

    function createAssociationClass() {
      return elementFactory.createShape({
        type: `${MODELER_PREFIX}:Class`,
        expanded: true,
      });
    }

    function appendAssociationClass(event, element) {
      autoPlace.append(element, createAssociationClass(), {
        connection: { type: `${MODELER_PREFIX}:AssociationClassConnection` },
      });
    }

    function appendAssociationClassStart(event) {
      create.start(event, createAssociationClass(), { source: element });
    }

    function appendClass(event, element, options = {}) {
      const shape = elementFactory.createShape(
        assign({ type: `${MODELER_PREFIX}:Class` }, options),
      );

      autoPlace.append(element, shape, {
        connection: { type: `${MODELER_PREFIX}:Association` },
      });
    }

    function appendClassWithAttributes(event, element) {
      appendClass(event, element);
    }

    function appendCollapsedClass(event, element) {
      appendClass(event, element, { expanded: false });
    }

    function appendClassStart(event, options = {}) {
      const shape = elementFactory.createShape(
        assign({ type: `${MODELER_PREFIX}:Class` }, options),
      );

      create.start(event, shape, { source: element });
    }

    function appendClassWithAttributesStart(event) {
      appendClassStart(event);
    }

    function appendCollapsedClassStart(event) {
      appendClassStart(event, { expanded: false });
    }

    function changeAssociationType(event, element, newType) {
      modeling.updateProperties(element, { associationType: newType });
    }

    const actions = {};

    // CustomModelerTodo: Define the context menu entries for each element type.
    // "group" is the row in which the action will be displayed. Within a row, elements are in the same order as they are assigned to the actions object.
    // "className" is the icon to be displayed.
    // "title" is the tooltip to be displayed.

    // Class actions
    if (is(element, `${MODELER_PREFIX}:Class`)) {
      assign(actions, {
        "append-class-collapsed": {
          group: "row_1",
          imageUrl: generatedIcons["cd-class-simple"],
          title: "Append collapsed class",
          action: {
            click: appendCollapsedClass,
            dragstart: appendCollapsedClassStart,
          },
        },
      });
      assign(actions, {
        "append-class-attributes-only": {
          group: "row_1",
          imageUrl: generatedIcons["cd-class-attributes-only"],
          title: "Append class with attributes",
          action: {
            click: appendClassWithAttributes,
            dragstart: appendClassWithAttributesStart,
          },
        },
      });
      assign(actions, {
        connect: {
          group: "row_2",
          imageUrl: generatedIcons["cd-association-standard"],
          title: "Connect",
          action: {
            click: startConnect,
            dragstart: startConnect,
          },
        },
      });

      if (canBeAssociationClass(element)) {
        assign(actions, {
          "connect-association-class": {
            group: "row_2",
            imageUrl: generatedIcons["cd-association-class-connection"],
            title: "Connect to an association as its association class",
            action: {
              click: startConnectAssociationClass,
              dragstart: startConnectAssociationClass,
            },
          },
        });
      }
    }

    if (is(element, `${MODELER_PREFIX}:Association`) && !isLabel(element)) {
      let rowNumber = 0;
      for (let type in ASSOCIATION_TYPES) {
        if (
          !(element.businessObject.associationType === ASSOCIATION_TYPES[type])
        ) {
          assign(actions, {
            [`change-association-to-${ASSOCIATION_TYPES[type]}`]: {
              group: `row_${rowNumber}`,
              imageUrl:
                generatedIcons[`cd-association-${ASSOCIATION_TYPES[type]}`],
              title: `Change association type to ${ASSOCIATION_TYPES[type]}`,
              action: {
                click: (event, element) =>
                  changeAssociationType(
                    event,
                    element,
                    ASSOCIATION_TYPES[type],
                  ),
              },
            },
          });
          rowNumber++;
        }
      }

      if (canHaveAssociationClass(element)) {
        assign(actions, {
          "append-association-class": {
            group: "association-class",
            imageUrl: generatedIcons["cd-class-association-class"],
            title: "Append association class",
            action: {
              click: appendAssociationClass,
              dragstart: appendAssociationClassStart,
            },
          },
          "connect-association-class": {
            group: "association-class",
            imageUrl: generatedIcons["cd-association-class-connection"],
            title: "Connect to an association class",
            action: {
              click: startConnectAssociationClass,
              dragstart: startConnectAssociationClass,
            },
          },
        });
      }
    }

    // Common actions
    assign(actions, {
      delete: {
        group: "row_3",
        className: "bpmn-icon-trash",
        title: "Remove",
        action: {
          click: removeElement,
          dragstart: removeElement,
        },
      },
    });
    return actions;
  }
}

CustomContextPadProvider.$inject = [
  "typedConnect",
  "contextPad",
  "modeling",
  "elementFactory",
  "create",
  "autoPlace",
];
