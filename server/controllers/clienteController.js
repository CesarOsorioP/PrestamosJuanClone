import Cliente from '../models/Cliente.js';
import Credito from '../models/Credito.js';
import HistorialBorrado from '../models/HistorialBorrado.js';
import Cartera from '../models/Cartera.js';
import Visita from '../models/Visita.js';
import { registrarBorrado } from './historialBorradoController.js';
import { registrarAccion, resumenDiferencias } from './historialAccionController.js';

/**
 * @desc    Obtener todos los clientes
 * @route   GET /api/clientes
 * @access  Private
 */
export const getClientes = async (req, res, next) => {
  try {
    const { search, cartera, page = 1, limit = 50, archivados, supervision, rf } = req.query;

    const query = {};
    const condiciones = [];

    // Filtro de archivados (SIEMPRE debe aplicarse)
    if (archivados === 'true') {
      condiciones.push({ esArchivado: true });
    } else {
      // No archivados: esArchivado debe ser false, null o no existir
      condiciones.push({
        $or: [
          { esArchivado: false },
          { esArchivado: null },
          { esArchivado: { $exists: false } }
        ]
      });
    }

    // Filtro de supervisión
    if (supervision === 'true') {
      condiciones.push({ enSupervision: true });
    } else if (supervision === 'false') {
      condiciones.push({
        $or: [
          { enSupervision: false },
          { enSupervision: null },
          { enSupervision: { $exists: false } }
        ]
      });
    }

    // Filtro de RF
    if (rf === 'true' || rf === 'RF') {
      condiciones.push({ rf: 'RF' });
    }

    // Solo aplicar filtro de cartera para domiciliarios y supervisores con ciudad
    // Administradores y CEO ven todas las carteras (y supervisores sin ciudad si existieran)
    if (req.user && (req.user.role === 'domiciliario' || req.user.role === 'supervisor')) {
      if (req.user.ciudad === 'Guadalajara de Buga') {
        // Solo ven K3
        condiciones.push({ cartera: 'K3' });
      } else if (req.user.ciudad === 'Tuluá') {
        // Solo ven K1 y K2 (excluir K3)
        condiciones.push({
          $or: [
            { cartera: 'K1' },
            { cartera: 'K2' },
            { cartera: { $exists: false } } // Para clientes sin cartera definida (default K1)
          ]
        });
      }
    } else {
      // Para administradores y CEO, aplicar filtro de cartera solo si se especifica en query
      // Si no se especifica, verán todas las carteras
      if (cartera) {
        condiciones.push({ cartera: cartera });
      }
    }

    // Filtro de búsqueda
    if (search) {
      condiciones.push({
        $or: [
          { nombre: { $regex: search, $options: 'i' } },
          { documento: { $regex: search, $options: 'i' } },
          { telefono: { $regex: search, $options: 'i' } }
        ]
      });
    }

    // Construir query final: si hay múltiples condiciones, usar $and
    if (condiciones.length === 1) {
      Object.assign(query, condiciones[0]);
    } else if (condiciones.length > 1) {
      query.$and = condiciones;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const clientes = await Cliente.find(query)
      .populate('creditos')
      .sort({ fechaCreacion: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean()

    // lean() no incluye el virtual `id` y el frontend identifica los clientes por ese campo
    clientes.forEach(c => { c.id = c._id.toString(); });

    const total = await Cliente.countDocuments(query);

    res.status(200).json({
      success: true,
      count: clientes.length,
      total,
      data: clientes
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Obtener un cliente por ID
 * @route   GET /api/clientes/:id
 * @access  Private
 */
export const getCliente = async (req, res, next) => {
  try {
    const cliente = await Cliente.findById(req.params.id)
      .populate({
        path: 'creditos',
        populate: {
          path: 'cliente',
          select: 'nombre documento'
        }
      });

    if (!cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente no encontrado'
      });
    }

    res.status(200).json({
      success: true,
      data: cliente
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Crear un nuevo cliente
 * @route   POST /api/clientes
 * @access  Private
 */
export const createCliente = async (req, res, next) => {
  try {
    // Asegurar que esArchivado esté definido (por defecto false)
    const clienteData = {
      ...req.body,
      esArchivado: req.body.esArchivado !== undefined ? req.body.esArchivado : false
    };

    // Si viene una casilla elegida, revalidar que siga libre en la sección de su modalidad
    // (evita que dos usuarios asignen la misma casilla al mismo tiempo).
    if (clienteData.posicion !== undefined && clienteData.posicion !== null && clienteData.posicion !== '') {
      const posicionNum = parseInt(clienteData.posicion, 10);
      const resultado = await calcularPosicionesDisponibles(
        clienteData.cartera || 'K1',
        clienteData.tipoPagoEsperado || clienteData.tipoPago
      );
      // Solo se bloquea si se pudo determinar la sección; si no, se mantiene el comportamiento anterior
      if (!resultado.error && !resultado.posiciones.includes(posicionNum)) {
        return res.status(409).json({
          success: false,
          error: `La casilla ${posicionNum} ya está ocupada o no existe en esta sección. Elige otra.`
        });
      }
    }

    const cliente = await Cliente.create(clienteData);

    await registrarAccion({
      accion: 'crear',
      entidad: 'cliente',
      entidadId: cliente._id,
      clienteId: cliente._id,
      clienteNombre: cliente.nombre,
      descripcion: `Cliente creado: ${cliente.nombre} (documento ${cliente.documento})`,
      despues: { nombre: cliente.nombre, documento: cliente.documento, cartera: cliente.cartera, telefono: cliente.telefono },
      usuario: req.user?._id || null,
      usuarioNombre: req.user?.nombre || null
    });

    res.status(201).json({
      success: true,
      data: cliente
    });
  } catch (error) {
    next(error);
  }
};

const CAMPOS_EDITABLES_CLIENTE = ['nombre', 'documento', 'telefono', 'direccion', 'barrio', 'direccionTrabajo', 'correo', 'cartera', 'tipoPago', 'posicion', 'tipoPagoEsperado', 'rf'];
const ETIQUETAS_CAMPOS_CLIENTE = {
  nombre: 'nombre', documento: 'documento', telefono: 'teléfono', direccion: 'dirección', barrio: 'barrio',
  direccionTrabajo: 'dirección de trabajo', correo: 'correo', cartera: 'cartera', tipoPago: 'tipo de pago',
  posicion: 'posición', tipoPagoEsperado: 'tipo de pago esperado', rf: 'RF'
};

/**
 * @desc    Actualizar un cliente
 * @route   PUT /api/clientes/:id
 * @access  Private
 */
export const updateCliente = async (req, res, next) => {
  try {
    // Si se está activando RF, actualizar la fecha solo si no se proporciona una específica
    if (req.body.rf === 'RF' && !req.body.fechaRF) {
      req.body.fechaRF = new Date();
    }

    const clienteAntes = await Cliente.findById(req.params.id).lean();
    if (!clienteAntes) {
      return res.status(404).json({
        success: false,
        error: 'Cliente no encontrado'
      });
    }

    const cliente = await Cliente.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate('creditos');

    if (!cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente no encontrado'
      });
    }

    const diff = resumenDiferencias(clienteAntes, cliente.toObject(), CAMPOS_EDITABLES_CLIENTE, ETIQUETAS_CAMPOS_CLIENTE);
    if (diff.huboCambios) {
      await registrarAccion({
        accion: 'editar',
        entidad: 'cliente',
        entidadId: cliente._id,
        clienteId: cliente._id,
        clienteNombre: cliente.nombre,
        descripcion: diff.descripcion,
        antes: diff.antes,
        despues: diff.despues,
        usuario: req.user?._id || null,
        usuarioNombre: req.user?.nombre || null
      });
    }

    res.status(200).json({
      success: true,
      data: cliente
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Eliminar un cliente
 * @route   DELETE /api/clientes/:id
 * @access  Private
 */
export const deleteCliente = async (req, res, next) => {
  try {
    const cliente = await Cliente.findById(req.params.id);

    if (!cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente no encontrado'
      });
    }

    // Liberar la posición del cliente (se libera automáticamente al eliminar)

    // Eliminar todos los créditos asociados
    await Credito.deleteMany({ cliente: req.params.id });

    // Eliminar el cliente
    await Cliente.findByIdAndDelete(req.params.id);

    // Registrar en historial
    await registrarBorrado({
      tipo: 'cliente',
      idOriginal: req.params.id,
      detalles: cliente, // Snapshot completo del cliente antes de borrar
      usuario: req.user._id,
      usuarioNombre: req.user.nombre,
      metadata: {
        nombreItem: cliente.nombre,
        documento: cliente.documento
      }
    });

    res.status(200).json({
      success: true,
      message: 'Cliente eliminado correctamente'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Actualizar coordenadas GPS de un cliente
 * @route   PUT /api/clientes/:id/coordenadas
 * @access  Private
 */
export const updateCoordenadas = async (req, res, next) => {
  try {
    const { tipo, coordenadas, entidad = 'cliente' } = req.body;
    const cliente = await Cliente.findById(req.params.id);

    if (!cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente no encontrado'
      });
    }

    if (entidad === 'fiador') {
      if (!cliente.fiador) {
        cliente.fiador = {};
      }
      const campo = tipo === 'trabajo' ? 'coordenadasTrabajo' : 'coordenadasResidencia';
      const campoFecha = tipo === 'trabajo' ? 'coordenadasTrabajoActualizada' : 'coordenadasResidenciaActualizada';

      cliente.fiador[campo] = coordenadas;
      cliente.fiador[campoFecha] = new Date();
    } else {
      const campo = tipo === 'trabajo' ? 'coordenadasTrabajo' : 'coordenadasResidencia';
      const campoFecha = tipo === 'trabajo' ? 'coordenadasTrabajoActualizada' : 'coordenadasResidenciaActualizada';

      cliente[campo] = coordenadas;
      cliente[campoFecha] = new Date();
    }

    await cliente.save();

    res.status(200).json({
      success: true,
      data: cliente
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Archivar un cliente (liberar posición pero mantener información)
 * @route   PUT /api/clientes/:id/archivar
 * @access  Private
 */
export const archivarCliente = async (req, res, next) => {
  try {
    const cliente = await Cliente.findById(req.params.id);

    if (!cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente no encontrado'
      });
    }

    // Verificar si el cliente ya está archivado
    if (cliente.esArchivado) {
      return res.status(400).json({
        success: false,
        error: 'El cliente ya está archivado'
      });
    }

    // Liberar la posición del cliente (permitir archivar incluso con créditos pendientes)
    cliente.posicion = null;
    cliente.esArchivado = true;

    await cliente.save();

    res.status(200).json({
      success: true,
      message: 'Cliente archivado correctamente',
      data: cliente
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Desarchivar un cliente (asignar nueva posición)
 * @route   PUT /api/clientes/:id/desarchivar
 * @access  Private
 */
// Helper: Determinar el tipo de pago del cliente basándose en créditos activos
const obtenerTipoPagoCliente = (cliente) => {
  if (!cliente) return null;

  // El tipo declarado del cliente fija su casilla. Tiene prioridad sobre el
  // derivado de créditos: un crédito viejo de otra modalidad que quedó con
  // cuotas pendientes (p. ej. terminado "incompleto") no debe retener al
  // cliente en la sección anterior, ni un crédito nuevo de otra modalidad
  // debe moverlo de sección silenciosamente.
  if (cliente.tipoPagoEsperado) {
    return cliente.tipoPagoEsperado;
  }

  if (!cliente.creditos || cliente.creditos.length === 0) {
    return null;
  }

  // Buscar créditos activos o en mora (con cuotas no pagadas)
  const creditoActivo = cliente.creditos.find(c => {
    // Un crédito ya renovado no es activo: su saldo se trasladó al crédito de renovación.
    // Ignorarlo evita que cuotas huérfanas de una renovación clasifiquen mal el tipo del cliente.
    if (c.renovado) return false;
    // Un crédito desactivado manualmente tampoco cuenta como activo
    if (c.desactivado) return false;
    if (!c.cuotas || c.cuotas.length === 0) return false;
    const tieneCuotasPendientes = c.cuotas.some(cuota => !cuota.pagado);
    return tieneCuotasPendientes && c.tipo;
  });

  // Si hay crédito activo, usar su tipo de pago
  if (creditoActivo && creditoActivo.tipo) {
    return creditoActivo.tipo;
  }

  // Último recurso: el tipo del crédito más reciente (aunque esté pagado o renovado).
  // Un cliente con posición asignada sigue ocupando la sección de su último crédito;
  // sin este fallback quedaría "sin tipo" y su posición se ofrecería como disponible.
  const creditosConTipo = cliente.creditos.filter(c => c.tipo);
  if (creditosConTipo.length > 0) {
    const masReciente = creditosConTipo.reduce((a, b) =>
      new Date(b.fechaCreacion || 0) >= new Date(a.fechaCreacion || 0) ? b : a
    );
    return masReciente.tipo;
  }

  return null;
};

export const desarchivarCliente = async (req, res, next) => {
  try {
    const { posicion, cartera: nuevaCartera, tipoPago: nuevoTipoPago } = req.body; // Posición, cartera y tipo de pago opcionales
    const cliente = await Cliente.findById(req.params.id);

    if (!cliente) {
      return res.status(404).json({
        success: false,
        error: 'Cliente no encontrado'
      });
    }

    if (!cliente.esArchivado) {
      return res.status(400).json({
        success: false,
        error: 'El cliente no está archivado'
      });
    }

    // Actualizar cartera y tipo de pago si se proporcionan
    if (nuevaCartera) {
      cliente.cartera = nuevaCartera;
    }
    if (nuevoTipoPago) {
      cliente.tipoPagoEsperado = nuevoTipoPago;
    }

    const cartera = cliente.cartera || 'K1';
    // Determinar el tipo de pago basándose en créditos activos o el nuevo tipoPagoEsperado
    const tipoPagoCliente = obtenerTipoPagoCliente(cliente);

    // Si se proporciona una posición específica, validarla
    if (posicion !== undefined && posicion !== null) {
      const posicionNum = parseInt(posicion);

      // Validar que la posición sea un número válido
      if (isNaN(posicionNum)) {
        return res.status(400).json({
          success: false,
          error: 'La posición debe ser un número válido'
        });
      }

      // Construir query para verificar si la posición está ocupada
      // Primero buscar cualquier cliente en esa posición (sin considerar tipo de pago)
      const queryBase = {
        cartera,
        posicion: posicionNum,
        esArchivado: { $ne: true },
        _id: { $ne: req.params.id }
      };

      // Buscar TODOS los clientes en esa posición: en K1/K3 una misma posición
      // puede estar ocupada por dos clientes (uno semanal y uno quincenal/mensual),
      // así que hay que verificar el conflicto contra cada ocupante.
      const ocupantes = await Cliente.find(queryBase);
      let clienteOcupando = null;

      if (ocupantes.length > 0) {
        // Para K1 y K3, verificar conflicto de tipos contra cada ocupante
        // - Semanal ocupa su propia ranura
        // - Quincenal y Mensual comparten ranura (conflictúan entre sí)
        if ((cartera === 'K1' || cartera === 'K3') && tipoPagoCliente) {
          const esGrupoQuincenalMensual = (t) => t === 'quincenal' || t === 'mensual';
          const sonConflictivos = (t1, t2) => {
            if (!t1 || !t2) return true; // Tipo indeterminable: asumir conflicto para no duplicar la posición
            if (t1 === t2) return true; // Mismo tipo siempre conflictúa
            if (esGrupoQuincenalMensual(t1) && esGrupoQuincenalMensual(t2)) return true; // Quincenal y Mensual conflictúan
            return false;
          };

          clienteOcupando = ocupantes.find(ocupante =>
            sonConflictivos(tipoPagoCliente, obtenerTipoPagoCliente(ocupante))
          ) || null;
        } else {
          // K2 (o sin tipo determinable): cualquier ocupante bloquea la posición
          clienteOcupando = ocupantes[0];
        }
      }

      if (clienteOcupando) {
        return res.status(400).json({
          success: false,
          error: `La posición ${posicion} ya está ocupada por otro cliente`
        });
      }

      // Validar rango de posición según cartera
      const capacidadMaxima = (cartera === 'K1' || cartera === 'K3') ? 150 : 225;
      if (posicionNum < 1 || posicionNum > capacidadMaxima) {
        return res.status(400).json({
          success: false,
          error: `La posición debe estar entre 1 y ${capacidadMaxima} para la cartera ${cartera}`
        });
      }

      cliente.posicion = posicionNum;
    } else {
      // Si no se proporciona posición, asignar automáticamente la primera disponible
      // Obtener todos los clientes de la cartera y filtrar en memoria por tipo de pago
      const todosLosClientes = await Cliente.find({
        cartera,
        esArchivado: { $ne: true }
      });

      // Filtrar clientes que tienen el mismo tipo de pago (basándose en créditos activos)
      const clientesMismoTipo = todosLosClientes.filter(c => {
        if (cartera === 'K2') {
          return true; // Para K2, todos los clientes cuentan
        }

        if ((cartera === 'K1' || cartera === 'K3') && tipoPagoCliente) {
          const tipoPagoOtroCliente = obtenerTipoPagoCliente(c);

          // Tipo indeterminable: asumir conflicto para no asignar su misma posición
          if (!tipoPagoOtroCliente) return true;

          const esGrupoQuincenalMensual = (t) => t === 'quincenal' || t === 'mensual';

          // Conflicto si es el mismo tipo o si ambos son del grupo quincenal/mensual
          if (tipoPagoOtroCliente === tipoPagoCliente) return true;
          if (esGrupoQuincenalMensual(tipoPagoOtroCliente) && esGrupoQuincenalMensual(tipoPagoCliente)) return true;

          return false;
        }

        return false;
      });

      const posicionesOcupadas = clientesMismoTipo
        .map(c => c.posicion)
        .filter(Boolean);

      const capacidadMaxima = (cartera === 'K1' || cartera === 'K3') ? 150 : 225;
      let nuevaPosicion = 1;
      while (posicionesOcupadas.includes(nuevaPosicion) && nuevaPosicion <= capacidadMaxima) {
        nuevaPosicion++;
      }

      if (nuevaPosicion > capacidadMaxima) {
        return res.status(400).json({
          success: false,
          error: 'No hay posiciones disponibles en esta cartera'
        });
      }

      cliente.posicion = nuevaPosicion;
    }

    cliente.esArchivado = false;

    await cliente.save();

    res.status(200).json({
      success: true,
      message: 'Cliente desarchivado correctamente',
      data: cliente
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Helper: calcula las posiciones libres de la sección de una cartera que corresponde
 * a un tipo de pago. Devuelve { posiciones, seccion } o { status, error } si la cartera
 * o el tipo de pago no son válidos.
 *
 * `excluirClienteId` permite ignorar a un cliente concreto (útil al mover a ese mismo
 * cliente de sección: su casilla actual no debe contar como ocupada).
 */
const calcularPosicionesDisponibles = async (nombreCartera, tipoPago, { excluirClienteId = null } = {}) => {
  // 1. Obtener configuración de la cartera
  const carteraConfig = await Cartera.findOne({ nombre: nombreCartera });
  if (!carteraConfig) {
    return { status: 404, error: `Cartera ${nombreCartera} no encontrada` };
  }

  // 2. Determinar a qué sección aplica el tipo de pago
  let seccionAplicable = null;

  if (carteraConfig.secciones.length === 1) {
    // Si solo hay una sección (ej: K2), usar esa
    seccionAplicable = carteraConfig.secciones[0];
  } else {
    // Si hay múltiples (ej: K1, K3), buscar la que contiene el tipoPago
    if (!tipoPago) {
      return { status: 400, error: 'Debe especificar el tipo de pago para esta cartera' };
    }
    seccionAplicable = carteraConfig.secciones.find(s =>
      s.tiposPagoPermitidos.includes(tipoPago)
    );
  }

  if (!seccionAplicable) {
    return { status: 400, error: `El tipo de pago ${tipoPago} no es válido para la cartera ${nombreCartera}` };
  }

  const { capacidad: capacidadMaxima, tiposPagoPermitidos } = seccionAplicable;

  // 3. Obtener TODOS los clientes de la cartera (no archivados y con posición).
  // Como el tipo se deriva de créditos, se traen y se filtra en memoria.
  const filtro = {
    cartera: nombreCartera,
    esArchivado: { $ne: true },
    posicion: { $ne: null }
  };
  if (excluirClienteId) {
    filtro._id = { $ne: excluirClienteId };
  }
  const todosLosClientes = await Cliente.find(filtro);

  // 4. Filtrar clientes que ocupan espacio EN ESTA SECCIÓN
  const clientesOcupando = todosLosClientes.filter(cliente => {
    const tipoCliente = obtenerTipoPagoCliente(cliente);

    // Si no se puede determinar el tipo, no sabemos en qué sección está:
    // bloquear su posición en TODAS las secciones. Es preferible no ofrecer
    // una posición dudosa a asignarla dos veces.
    if (!tipoCliente) return true;

    return tiposPagoPermitidos.includes(tipoCliente);
  });

  const posicionesOcupadas = new Set(
    clientesOcupando.map(c => c.posicion).filter(p => typeof p === 'number')
  );

  // 5. Generar lista de disponibles
  const posiciones = [];
  for (let i = 1; i <= capacidadMaxima; i++) {
    if (!posicionesOcupadas.has(i)) {
      posiciones.push(i);
    }
  }

  return { posiciones, seccion: seccionAplicable };
};

// @desc    Obtener posiciones disponibles para una cartera y tipo de pago
// @route   GET /api/clientes/posiciones-disponibles/:cartera
// @access  Private
export const getPosicionesDisponibles = async (req, res, next) => {
  try {
    const { cartera: nombreCartera } = req.params;
    const { tipoPago } = req.query; // 'semanal', 'quincenal', 'mensual', 'diario'

    const resultado = await calcularPosicionesDisponibles(nombreCartera, tipoPago);
    if (resultado.error) {
      return res.status(resultado.status).json({ success: false, error: resultado.error });
    }

    res.status(200).json({
      success: true,
      data: resultado.posiciones
    });
  } catch (error) {
    next(error);
  }
};

// Carteras en las que, por ahora, se permite mover a un cliente de sección
// (Semanal <-> Quincenal/Mensual) desde la renovación de un crédito.
export const CARTERAS_CON_CAMBIO_SECCION = ['K1'];

// @desc    Mover un cliente a otra sección de su cartera (ej: de Quincenal/Mensual a Semanal)
//          y asignarle una posición libre en la sección destino.
// @route   PUT /api/clientes/:id/mover-seccion
// @access  Private
export const moverSeccionCliente = async (req, res, next) => {
  try {
    const { tipoPago, posicion } = req.body;
    const posicionNum = parseInt(posicion, 10);
    const TIPOS_VALIDOS = ['semanal', 'quincenal', 'mensual', 'diario'];

    if (!TIPOS_VALIDOS.includes(tipoPago)) {
      return res.status(400).json({ success: false, error: 'Tipo de pago no válido' });
    }
    if (isNaN(posicionNum) || posicionNum < 1) {
      return res.status(400).json({ success: false, error: 'La posición debe ser un número válido' });
    }

    const clienteAntes = await Cliente.findById(req.params.id).lean();
    if (!clienteAntes) {
      return res.status(404).json({ success: false, error: 'Cliente no encontrado' });
    }
    if (clienteAntes.esArchivado) {
      return res.status(400).json({ success: false, error: 'No se puede mover de sección un cliente archivado' });
    }

    const cartera = clienteAntes.cartera || 'K1';
    if (!CARTERAS_CON_CAMBIO_SECCION.includes(cartera)) {
      return res.status(400).json({
        success: false,
        error: `El cambio de sección no está habilitado para la cartera ${cartera}`
      });
    }

    // Verificar justo antes de escribir que la posición siga libre en la sección destino
    // (otro usuario pudo haberla tomado mientras se llenaba el formulario).
    const resultado = await calcularPosicionesDisponibles(cartera, tipoPago, { excluirClienteId: req.params.id });
    if (resultado.error) {
      return res.status(resultado.status).json({ success: false, error: resultado.error });
    }
    if (!resultado.posiciones.includes(posicionNum)) {
      return res.status(409).json({
        success: false,
        error: `La posición #${posicionNum} ya no está disponible en la sección ${resultado.seccion.titulo}. Elige otra.`
      });
    }

    const cliente = await Cliente.findByIdAndUpdate(
      req.params.id,
      { $set: { tipoPagoEsperado: tipoPago, posicion: posicionNum } },
      { new: true, runValidators: true }
    );

    const diff = resumenDiferencias(clienteAntes, cliente.toObject(), ['tipoPagoEsperado', 'posicion'], ETIQUETAS_CAMPOS_CLIENTE);
    if (diff.huboCambios) {
      await registrarAccion({
        accion: 'editar',
        entidad: 'cliente',
        entidadId: cliente._id,
        clienteId: cliente._id,
        clienteNombre: cliente.nombre,
        descripcion: `Cambio de sección a ${resultado.seccion.titulo} (renovación): ${diff.descripcion}`,
        antes: diff.antes,
        despues: diff.despues,
        usuario: req.user?._id || null,
        usuarioNombre: req.user?.nombre || null
      });
    }

    res.status(200).json({ success: true, data: cliente });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Obtener historial completo de un documento (cédula)
 * @route   GET /api/clientes/historial-documento/:documento
 * @access  Private
 */
export const getHistorialDocumento = async (req, res, next) => {
  try {
    const { documento } = req.params;

    if (!documento || documento.length < 3) {
      return res.status(400).json({
        success: false,
        error: 'El documento debe tener al menos 3 caracteres'
      });
    }

    // 1. Buscar clientes activos y archivados con ese documento
    const clientes = await Cliente.find({
      documento: { $regex: documento, $options: 'i' }
    }).lean();

    // 1b. Buscar clientes a los que esta cédula les sirve de fiador
    const documentoEscapado = documento.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const clientesComoFiador = await Cliente.find({
      'fiador.documento': { $regex: documentoEscapado, $options: 'i' }
    }).lean();

    // 1c. Visitas no aprobadas donde la cédula aparece como solicitante o como fiador
    const visitasNoAprobadas = await Visita.find({
      estadoDecision: 'rechazada',
      $or: [
        { 'solicitante.cc': { $regex: documentoEscapado, $options: 'i' } },
        { 'fiador.cc': { $regex: documentoEscapado, $options: 'i' } }
      ]
    }).sort({ fechaDecision: -1 }).lean();

    // 2. Buscar en historial de borrados (clientes eliminados)
    const historialBorrados = await HistorialBorrado.find({
      tipo: 'cliente',
      $or: [
        { 'detalles.documento': { $regex: documento, $options: 'i' } },
        { 'metadata.documento': { $regex: documento, $options: 'i' } }
      ]
    }).sort({ fechaBorrado: -1 }).lean();

    // 3. Procesar información de clientes
    const clientesInfo = clientes.map(cliente => {
      // Recopilar notas de todos los créditos
      const notasCreditos = [];
      if (cliente.creditos && cliente.creditos.length > 0) {
        cliente.creditos.forEach((credito, idx) => {
          if (credito.notas && credito.notas.length > 0) {
            credito.notas.forEach(nota => {
              notasCreditos.push({
                texto: nota.texto,
                fecha: nota.fecha,
                creditoIndex: idx + 1,
                creditoMonto: credito.monto,
                creditoTipo: credito.tipo
              });
            });
          }
        });
      }

      // Ordenar notas por fecha (más reciente primero)
      notasCreditos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

      return {
        _id: cliente._id,
        nombre: cliente.nombre,
        documento: cliente.documento,
        telefono: cliente.telefono,
        direccion: cliente.direccion,
        barrio: cliente.barrio,
        cartera: cliente.cartera,
        etiqueta: cliente.etiqueta,
        esArchivado: cliente.esArchivado,
        fechaCreacion: cliente.fechaCreacion,
        totalCreditos: cliente.creditos?.length || 0,
        notasCreditos,
        esVetado: cliente.etiqueta === 'vetado',
        esPerdido: cliente.etiqueta === 'perdido'
      };
    });

    // 4. Procesar historial de borrados
    const borradosInfo = historialBorrados.map(registro => ({
      nombreOriginal: registro.detalles?.nombre || registro.metadata?.nombreItem || 'N/A',
      documentoOriginal: registro.detalles?.documento || registro.metadata?.documento || 'N/A',
      fechaBorrado: registro.fechaBorrado,
      usuarioBorrado: registro.usuarioNombre,
      etiquetaOriginal: registro.detalles?.etiqueta || null
    }));

    // 4b. Clientes respaldados como fiador: se envía el cliente completo (con créditos)
    // para mostrar las tarjetas y el detalle de crédito en solo lectura.
    const comoFiador = clientesComoFiador.map(cliente => ({
      ...cliente,
      esVetado: cliente.etiqueta === 'vetado',
      esPerdido: cliente.etiqueta === 'perdido'
    }));

    // 4c. Visitas no aprobadas: se indica en qué rol aparece la cédula buscada
    const regexDoc = new RegExp(documentoEscapado, 'i');
    const visitasRechazadas = visitasNoAprobadas.map(v => ({
      ...v,
      rolBuscado: regexDoc.test(v.solicitante?.cc || '') ? 'solicitante' : 'fiador'
    }));

    // 5. Construir respuesta
    const tieneHistorial = clientes.length > 0 || historialBorrados.length > 0 || comoFiador.length > 0 || visitasRechazadas.length > 0;
    const hayVetados = clientesInfo.some(c => c.esVetado);
    const hayPerdidos = clientesInfo.some(c => c.esPerdido);

    res.status(200).json({
      success: true,
      data: {
        tieneHistorial,
        hayVetados,
        hayPerdidos,
        clientes: clientesInfo,
        comoFiador,
        visitasRechazadas,
        borrados: borradosInfo,
        resumen: {
          totalClientes: clientes.length,
          totalComoFiador: comoFiador.length,
          totalVisitasRechazadas: visitasRechazadas.length,
          clientesActivos: clientes.filter(c => !c.esArchivado).length,
          clientesArchivados: clientes.filter(c => c.esArchivado).length,
          vecesBorrado: historialBorrados.length,
          totalNotas: clientesInfo.reduce((acc, c) => acc + c.notasCreditos.length, 0)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};
