// Connect's own hover handling runs at the default priority (1000), ConnectPreview marks the
// hovered element at 900. Restrict the result in between.
const RESTRICT_HOVER_PRIORITY = 950;

/**
 * Starts connect operations that may only create connections of a given type.
 * Hovered elements that would result in another type of connection are rejected.
 *
 * Which type of connection results from a source and target is still decided by the rules.
 */
export default class TypedConnect {
  constructor(eventBus, connect) {
    this._connect = connect;
    this._pendingType = null;

    // dragging fires connect.init synchronously within connect.start
    eventBus.on("connect.init", (event) => {
      event.context.connectionType = this._pendingType;
    });

    eventBus.on("connect.hover", RESTRICT_HOVER_PRIORITY, function (event) {
      const context = event.context;
      const { connectionType, canExecute } = context;

      if (!connectionType || !canExecute) {
        return;
      }

      if (canExecute.type !== connectionType) {
        context.canExecute = false;
        context.source = null;
        context.target = null;
      }
    });
  }

  /**
   * @param {Event} event
   * @param {Element} source the element to start connecting from
   * @param {string} connectionType the only type of connection that may be created
   * @param {boolean} [autoActivate=false]
   */
  start(event, source, connectionType, autoActivate) {
    this._pendingType = connectionType;

    try {
      this._connect.start(event, source, autoActivate);
    } finally {
      this._pendingType = null;
    }
  }
}

TypedConnect.$inject = ["eventBus", "connect"];
