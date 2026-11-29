import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, Printer, UserPlus, X, Briefcase, Trash2, PlusCircle, Search, Pencil, CheckCircle, XCircle, Clock, Eye } from 'lucide-react';
import { BARRIOS_TULUA, BARRIOS_BUGA } from '../constants/barrios';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const Visitas = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [showCarteraModal, setShowCarteraModal] = useState(false);
    const [selectedVisit, setSelectedVisit] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState(null);

    // Estados para manejar la selección de barrios
    const [showBarriosSolicitanteCasa, setShowBarriosSolicitanteCasa] = useState(false);
    const [barrioSearchSolicitanteCasa, setBarrioSearchSolicitanteCasa] = useState('');
    const [showBarriosSolicitanteTrabajo, setShowBarriosSolicitanteTrabajo] = useState(false);
    const [barrioSearchSolicitanteTrabajo, setBarrioSearchSolicitanteTrabajo] = useState('');
    const [showBarriosFiadorCasa, setShowBarriosFiadorCasa] = useState(false);
    const [barrioSearchFiadorCasa, setBarrioSearchFiadorCasa] = useState('');
    const [showBarriosFiadorTrabajo, setShowBarriosFiadorTrabajo] = useState(false);
    const [barrioSearchFiadorTrabajo, setBarrioSearchFiadorTrabajo] = useState('');

    const barriosRefSolicitanteCasa = useRef(null);
    const barriosRefSolicitanteTrabajo = useRef(null);
    const barriosRefFiadorCasa = useRef(null);
    const barriosRefFiadorTrabajo = useRef(null);

    const [visitas, setVisitas] = useState([]);
    const [loading, setLoading] = useState(true);

    // Decisión de visitas terminadas (aprobar / no aprobar)
    const [tabActiva, setTabActiva] = useState('pendiente');
    const [showRechazoModal, setShowRechazoModal] = useState(false);
    const [motivoRechazo, setMotivoRechazo] = useState('');
    const [guardandoDecision, setGuardandoDecision] = useState(false);
    const [visitaDetalle, setVisitaDetalle] = useState(null);

    const estadoDe = (v) => v.estadoDecision || 'pendiente';
    const visitasPendientes = visitas.filter(v => estadoDe(v) === 'pendiente');
    const visitasAprobadas = visitas
        .filter(v => estadoDe(v) === 'aprobada')
        .sort((a, b) => new Date(b.fechaDecision) - new Date(a.fechaDecision));
    const visitasRechazadas = visitas
        .filter(v => estadoDe(v) === 'rechazada')
        .sort((a, b) => new Date(b.fechaDecision) - new Date(a.fechaDecision));

    // Cerrar dropdowns al hacer clic fuera
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (barriosRefSolicitanteCasa.current && !barriosRefSolicitanteCasa.current.contains(event.target)) {
                setShowBarriosSolicitanteCasa(false);
            }
            if (barriosRefSolicitanteTrabajo.current && !barriosRefSolicitanteTrabajo.current.contains(event.target)) {
                setShowBarriosSolicitanteTrabajo(false);
            }
            if (barriosRefFiadorCasa.current && !barriosRefFiadorCasa.current.contains(event.target)) {
                setShowBarriosFiadorCasa(false);
            }
            if (barriosRefFiadorTrabajo.current && !barriosRefFiadorTrabajo.current.contains(event.target)) {
                setShowBarriosFiadorTrabajo(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Inicializar búsquedas de barrios con los valores existentes
    useEffect(() => {
        if (formData.solicitante.barrioCasa) {
            setBarrioSearchSolicitanteCasa(formData.solicitante.barrioCasa);
        }
        if (formData.solicitante.barrioTrabajo) {
            setBarrioSearchSolicitanteTrabajo(formData.solicitante.barrioTrabajo);
        }
        if (formData.fiador.barrioCasa) {
            setBarrioSearchFiadorCasa(formData.fiador.barrioCasa);
        }
        if (formData.fiador.barrioTrabajo) {
            setBarrioSearchFiadorTrabajo(formData.fiador.barrioTrabajo);
        }
    }, []);

    // Determinar qué lista de barrios usar según la ciudad del domiciliario
    const barriosDisponibles = useMemo(() => {
        // Si el usuario es domiciliario y tiene ciudad = "Guadalajara de Buga", usar BARRIOS_BUGA
        if (user && user.role === 'domiciliario' && user.ciudad === 'Guadalajara de Buga') {
            return BARRIOS_BUGA;
        }
        // Por defecto, usar BARRIOS_TULUA (para domiciliarios de Tuluá o cualquier otro rol)
        return BARRIOS_TULUA;
    }, [user]);

    // Función auxiliar para normalizar texto (quitar tildes y convertir a minúsculas)
    const normalizeText = (text) => {
        return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    };

    // Filtrar barrios según el término de búsqueda
    const filterBarrios = (searchTerm) => {
        if (!searchTerm) return [];
        return barriosDisponibles.filter(barrio =>
            normalizeText(barrio).includes(normalizeText(searchTerm))
        );
    };

    // Manejador para cambios en la búsqueda de barrios
    const handleBarrioSearchChange = (e, section, field) => {
        const value = e.target.value;

        // Actualizar el estado de búsqueda correspondiente
        if (section === 'solicitante' && field === 'barrioCasa') {
            setBarrioSearchSolicitanteCasa(value);
            setShowBarriosSolicitanteCasa(true);
        } else if (section === 'solicitante' && field === 'barrioTrabajo') {
            setBarrioSearchSolicitanteTrabajo(value);
            setShowBarriosSolicitanteTrabajo(true);
        } else if (section === 'fiador' && field === 'barrioCasa') {
            setBarrioSearchFiadorCasa(value);
            setShowBarriosFiadorCasa(true);
        } else if (section === 'fiador' && field === 'barrioTrabajo') {
            setBarrioSearchFiadorTrabajo(value);
            setShowBarriosFiadorTrabajo(true);
        }

        // Actualizar el formulario
        handleChange({
            target: {
                name: field,
                value: value
            }
        }, section);
    };

    // Manejador para seleccionar un barrio
    const handleBarrioSelect = (barrio, section, field) => {
        // Actualizar el formulario con el barrio seleccionado
        handleChange({
            target: {
                name: field,
                value: barrio
            }
        }, section);

        // Actualizar el estado de búsqueda correspondiente
        if (section === 'solicitante' && field === 'barrioCasa') {
            setBarrioSearchSolicitanteCasa(barrio);
            setShowBarriosSolicitanteCasa(false);
        } else if (section === 'solicitante' && field === 'barrioTrabajo') {
            setBarrioSearchSolicitanteTrabajo(barrio);
            setShowBarriosSolicitanteTrabajo(false);
        } else if (section === 'fiador' && field === 'barrioCasa') {
            setBarrioSearchFiadorCasa(barrio);
            setShowBarriosFiadorCasa(false);
        } else if (section === 'fiador' && field === 'barrioTrabajo') {
            setBarrioSearchFiadorTrabajo(barrio);
            setShowBarriosFiadorTrabajo(false);
        }
    };

    // Cargar visitas desde el backend
    useEffect(() => {
        const fetchVisitas = async () => {
            try {
                setLoading(true);
                const response = await api.get('/visitas?limit=1000');
                if (response.success) {
                    setVisitas(response.data);
                }
            } catch (error) {
                console.error('Error cargando visitas:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchVisitas();
    }, []);

    const handleEditVisit = (visit) => {
        const visitId = visit._id || visit.id;
        setEditingId(visitId);
        setIsEditing(true);

        // Formatear fechas para los inputs de tipo date (YYYY-MM-DD)
        const fechaAgendamiento = visit.fechaAgendamiento ? visit.fechaAgendamiento.split('T')[0] : '';
        const fechaVisita = visit.fechaVisita ? visit.fechaVisita.split('T')[0] : '';

        setFormData({
            fechaAgendamiento,
            fechaVisita,
            tipoPrestamo: visit.tipoPrestamo || '',
            numeroCliente: visit.numeroCliente || '',
            valorPrestamo: visit.valorPrestamo || '',
            valorCuota: visit.valorCuota || '',
            solicitante: {
                nombre: visit.solicitante.nombre || '',
                cc: visit.solicitante.cc || '',
                telefono: visit.solicitante.telefono || '',
                direccionCasa: visit.solicitante.direccionCasa || '',
                barrioCasa: visit.solicitante.barrioCasa || '',
                direccionTrabajo: visit.solicitante.direccionTrabajo || '',
                barrioTrabajo: visit.solicitante.barrioTrabajo || ''
            },
            fiador: {
                nombre: visit.fiador.nombre || '',
                cc: visit.fiador.cc || '',
                telefono: visit.fiador.telefono || '',
                direccionCasa: visit.fiador.direccionCasa || '',
                barrioCasa: visit.fiador.barrioCasa || '',
                direccionTrabajo: visit.fiador.direccionTrabajo || '',
                barrioTrabajo: visit.fiador.barrioTrabajo || ''
            },
            observaciones: visit.observaciones || ''
        });

        // Actualizar búsquedas de barrios
        setBarrioSearchSolicitanteCasa(visit.solicitante.barrioCasa || '');
        setBarrioSearchSolicitanteTrabajo(visit.solicitante.barrioTrabajo || '');
        setBarrioSearchFiadorCasa(visit.fiador.barrioCasa || '');
        setBarrioSearchFiadorTrabajo(visit.fiador.barrioTrabajo || '');

        // Scroll al inicio para ver el formulario
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
        setEditingId(null);
        setFormData(initialFormState);
        setBarrioSearchSolicitanteCasa('');
        setBarrioSearchSolicitanteTrabajo('');
        setBarrioSearchFiadorCasa('');
        setBarrioSearchFiadorTrabajo('');
    };

    // Función helper para obtener la fecha de hoy en formato YYYY-MM-DD (local)
    const obtenerFechaHoyLocal = () => {
        const hoy = new Date();
        const year = hoy.getFullYear();
        const month = String(hoy.getMonth() + 1).padStart(2, '0');
        const day = String(hoy.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    // Función helper para formatear fecha visualmente (DD/MM/YYYY) sin desfase
    const formatearFechaVisual = (fechaISO) => {
        if (!fechaISO) return '';
        // Si viene como string completo ISO (ej: 2025-12-21T12:00:00.000Z), cortamos en la T
        // Esto asume que el servidor guardó la fecha "correcta" en UTC.
        // Al guardar a las 12:00, 2025-12-21T12:00:00 local -> UTC 17:00 (aprox).
        // Cortar el string UTC da "2025-12-21". Correcto.
        const fechaStr = typeof fechaISO === 'string' ? fechaISO.split('T')[0] : new Date(fechaISO).toISOString().split('T')[0];
        const [year, month, day] = fechaStr.split('-');
        return `${day}/${month}/${year}`;
    };

    const initialFormState = {
        fechaAgendamiento: obtenerFechaHoyLocal(),
        fechaVisita: '',
        tipoPrestamo: '',
        numeroCliente: '',
        valorPrestamo: '',
        valorCuota: '',
        solicitante: {
            nombre: '',
            cc: '',
            telefono: '',
            direccionCasa: '',
            barrioCasa: '',
            direccionTrabajo: '',
            barrioTrabajo: ''
        },
        fiador: {
            nombre: '',
            cc: '',
            telefono: '',
            direccionCasa: '',
            barrioCasa: '',
            direccionTrabajo: '',
            barrioTrabajo: ''
        },
        observaciones: ''
    };

    const [formData, setFormData] = useState(initialFormState);

    const handleChange = (e, section = null) => {
        const { name, value } = e.target;
        if (section) {
            setFormData(prev => ({
                ...prev,
                [section]: {
                    ...prev[section],
                    [name]: value
                }
            }));
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: value
            }));
        }
    };

    const handleAddVisit = async (e) => {
        e.preventDefault();
        try {
            // Preparar fechas forzando mediodía (12:00 PM) para evitar desfases de zona horaria
            let fechaAgendamientoISO = formData.fechaAgendamiento;
            if (formData.fechaAgendamiento) {
                const [year, month, day] = formData.fechaAgendamiento.split('-').map(Number);
                const fechaLocal = new Date(year, month - 1, day, 12, 0, 0);
                fechaAgendamientoISO = fechaLocal.toISOString();
            }

            let fechaVisitaISO = formData.fechaVisita;
            if (formData.fechaVisita) {
                const [year, month, day] = formData.fechaVisita.split('-').map(Number);
                const fechaLocal = new Date(year, month - 1, day, 12, 0, 0);
                fechaVisitaISO = fechaLocal.toISOString();
            }

            const visitaData = {
                ...formData,
                fechaAgendamiento: fechaAgendamientoISO,
                fechaVisita: fechaVisitaISO,
            };

            if (isEditing) {
                const response = await api.put(`/visitas/${editingId}`, visitaData);
                if (response.success) {
                    setVisitas(visitas.map(v => (v._id === editingId || v.id === editingId) ? response.data : v));
                    handleCancelEdit();
                }
            } else {
                const response = await api.post('/visitas', { ...visitaData, completada: false });
                if (response.success) {
                    setVisitas([...visitas, response.data]);
                    setFormData(initialFormState);
                    setBarrioSearchSolicitanteCasa('');
                    setBarrioSearchSolicitanteTrabajo('');
                    setBarrioSearchFiadorCasa('');
                    setBarrioSearchFiadorTrabajo('');
                }
            }
        } catch (error) {
            console.error(isEditing ? 'Error actualizando visita:' : 'Error creando visita:', error);
            alert(`Error al ${isEditing ? 'actualizar' : 'crear'} la visita. Por favor intenta de nuevo.`);
        }
    };

    const handleDeleteVisit = async (id) => {
        if (window.confirm('¿Estás seguro de eliminar esta visita?')) {
            try {
                const response = await api.delete(`/visitas/${id}`);
                if (response.success) {
                    setVisitas(visitas.filter(v => v._id !== id && v.id !== id));
                }
            } catch (error) {
                console.error('Error eliminando visita:', error);
                alert('Error al eliminar la visita. Por favor intenta de nuevo.');
            }
        }
    };

    // --- Aprobación en 3 pasos: cartera -> modalidad (tipo de pago) -> casilla ---
    const [carterasConfig, setCarterasConfig] = useState([]);
    const [aprobCartera, setAprobCartera] = useState(null);
    const [aprobTipoPago, setAprobTipoPago] = useState(null);
    const [aprobPosicion, setAprobPosicion] = useState(null);
    const [posicionesLibres, setPosicionesLibres] = useState([]);
    const [cargandoPosiciones, setCargandoPosiciones] = useState(false);
    const [errorPosiciones, setErrorPosiciones] = useState('');

    const CARTERAS_APROBACION = ['K1', 'K2', 'K3'];
    const ETIQUETA_TIPO = { diario: 'Diario', semanal: 'Semanal', quincenal: 'Quincenal', mensual: 'Mensual' };
    const COLOR_CARTERA = {
        K1: 'border-blue-200 bg-blue-50 text-blue-900 hover:border-blue-400',
        K2: 'border-green-200 bg-green-50 text-green-900 hover:border-green-400',
        K3: 'border-orange-200 bg-orange-50 text-orange-900 hover:border-orange-400'
    };

    const carterasAprobables = carterasConfig.filter(c => c.activa !== false && CARTERAS_APROBACION.includes(c.nombre));
    const carteraSeleccionadaObj = carterasConfig.find(c => c.nombre === aprobCartera);

    // Modalidades de la cartera elegida, con la sección (y su título) a la que pertenece cada una
    const modalidadesCartera = (carteraSeleccionadaObj?.secciones || []).flatMap(s =>
        (s.tiposPagoPermitidos || []).map(tipo => ({
            tipo,
            seccion: s.titulo || s.nombreInterno,
            capacidad: s.capacidad
        }))
    );

    const openCarteraModal = async (visit) => {
        setSelectedVisit(visit);
        // Si la visita ya fue aprobada, la cartera queda fija y solo se elige modalidad y casilla
        setAprobCartera(estadoDe(visit) === 'aprobada' ? visit.carteraAsignada : null);
        setAprobTipoPago(null);
        setAprobPosicion(null);
        setPosicionesLibres([]);
        setErrorPosiciones('');
        setShowCarteraModal(true);
        if (carterasConfig.length === 0) {
            try {
                const response = await api.get('/carteras');
                if (response.success) setCarterasConfig(response.data);
            } catch (error) {
                console.error('Error cargando carteras:', error);
            }
        }
    };

    const cerrarCarteraModal = () => {
        setShowCarteraModal(false);
        setAprobCartera(null);
        setAprobTipoPago(null);
        setAprobPosicion(null);
        setPosicionesLibres([]);
        setErrorPosiciones('');
    };

    const elegirCartera = (nombre) => {
        setAprobCartera(nombre);
        setAprobTipoPago(null);
        setAprobPosicion(null);
        setPosicionesLibres([]);
        setErrorPosiciones('');
    };

    const elegirModalidad = async (tipo) => {
        setAprobTipoPago(tipo);
        setAprobPosicion(null);
        setPosicionesLibres([]);
        setErrorPosiciones('');
        setCargandoPosiciones(true);
        try {
            const response = await api.get(`/clientes/posiciones-disponibles/${aprobCartera}?tipoPago=${tipo}`);
            if (response.success) {
                setPosicionesLibres(response.data || []);
                if (!response.data?.length) setErrorPosiciones('No hay casillas libres en esta modalidad.');
            }
        } catch (error) {
            setErrorPosiciones(error?.message || 'No se pudieron cargar las casillas libres.');
        } finally {
            setCargandoPosiciones(false);
        }
    };

    const reemplazarVisita = (actualizada) => {
        const id = actualizada._id || actualizada.id;
        setVisitas(prev => prev.map(v => (v._id === id || v.id === id) ? actualizada : v));
    };

    const guardarDecision = async (visit, payload) => {
        const visitId = visit._id || visit.id;
        setGuardandoDecision(true);
        try {
            const response = await api.put(`/visitas/${visitId}/decision`, payload);
            if (response.success) {
                reemplazarVisita(response.data);
                return response.data;
            }
        } catch (error) {
            console.error('Error guardando la decisión de la visita:', error);
            alert(error?.message || 'No se pudo guardar la decisión. Intenta de nuevo.');
        } finally {
            setGuardandoDecision(false);
        }
        return null;
    };

    // Aprobar: se guarda la decisión con la cartera y se abre el formulario de cliente prellenado
    // con la cartera, modalidad y casilla que eligió el usuario (nada se asigna automáticamente).
    const handleConfirmarAprobacion = async () => {
        if (!selectedVisit || !aprobCartera || !aprobTipoPago || !aprobPosicion) return;
        if (estadoDe(selectedVisit) === 'pendiente') {
            const ok = await guardarDecision(selectedVisit, { decision: 'aprobada', cartera: aprobCartera });
            if (!ok) return;
        }
        handleAddToClients(aprobCartera, selectedVisit, { tipoPago: aprobTipoPago, posicion: aprobPosicion });
    };

    const openRechazoModal = (visit) => {
        setSelectedVisit(visit);
        setMotivoRechazo('');
        setShowRechazoModal(true);
    };

    const handleConfirmarRechazo = async () => {
        if (!selectedVisit || !motivoRechazo.trim()) return;
        const ok = await guardarDecision(selectedVisit, { decision: 'rechazada', motivo: motivoRechazo.trim() });
        if (ok) {
            setShowRechazoModal(false);
            setSelectedVisit(null);
            setMotivoRechazo('');
        }
    };

    const handleAddToClients = (cartera, visit = selectedVisit, { tipoPago = null, posicion = null } = {}) => {
        if (!visit) return;

        const clientData = {
            nombre: visit.solicitante.nombre,
            documento: visit.solicitante.cc,
            telefono: visit.solicitante.telefono,
            direccion: visit.solicitante.direccionCasa,
            barrio: visit.solicitante.barrioCasa,
            direccionTrabajo: visit.solicitante.direccionTrabajo,
            fiador: {
                nombre: visit.fiador.nombre,
                documento: visit.fiador.cc,
                telefono: visit.fiador.telefono,
                direccion: visit.fiador.direccionCasa,
                barrio: visit.fiador.barrioCasa,
                direccionTrabajo: visit.fiador.direccionTrabajo
            }
        };

        navigate('/', {
            state: {
                openForm: true,
                cartera: cartera,
                tipoPago,
                posicion,
                clientData: clientData
            }
        });
    };

    // Cuerpo con todos los datos ingresados de la visita (se usa en la tarjeta y en Ver detalle)
    const renderCuerpoVisita = (visit) => (
            <div className="p-8 space-y-6 text-sm print:p-4 print:space-y-3 print:text-[11px]">
                {/* Fechas */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-1 print:gap-3">
                    <div className="flex flex-col">
                        <label className="text-xs font-semibold text-gray-600 mb-1 uppercase">Fecha Agendamiento</label>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800">
                            {formatearFechaVisual(visit.fechaAgendamiento)}
                        </div>
                    </div>
                    <div className="flex flex-col">
                        <label className="text-xs font-semibold text-gray-600 mb-1 uppercase">Fecha de la Visita</label>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800">
                            {formatearFechaVisual(visit.fechaVisita)}
                        </div>
                    </div>
                </div>

                {/* Información del Préstamo */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-6">
                        <div className="flex flex-col">
                            <label className="text-xs font-semibold text-gray-600 mb-1 uppercase">Tipo de Préstamo</label>
                            <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                                {visit.tipoPrestamo}
                            </div>
                        </div>
                        <div className="flex flex-col">
                            <label className="text-xs font-semibold text-gray-600 mb-1 uppercase">Valor del Préstamo</label>
                            <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                                {visit.valorPrestamo ? `$ ${visit.valorPrestamo}` : ''}
                            </div>
                        </div>
                    </div>
                    <div className="space-y-6">
                        <div className="flex flex-col">
                            <label className="text-xs font-semibold text-gray-600 mb-1 uppercase">Número de Cliente</label>
                            <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                                {visit.numeroCliente}
                            </div>
                        </div>
                        <div className="flex flex-col">
                            <label className="text-xs font-semibold text-gray-600 mb-1 uppercase">Valor Cuota</label>
                            <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                                {visit.valorCuota ? `$ ${visit.valorCuota}` : ''}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Solicitante */}
                <div className="space-y-4 border-t pt-4">
                    <h3 className="text-md font-bold text-gray-700 uppercase">Datos del Solicitante</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 print:grid-cols-1 print:gap-2">
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.solicitante.nombre}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.solicitante.cc}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.solicitante.telefono}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.solicitante.direccionCasa}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.solicitante.barrioCasa}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.solicitante.direccionTrabajo}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.solicitante.barrioTrabajo}
                        </div>
                    </div>
                </div>

                {/* Fiador */}
                <div className="space-y-4 border-t pt-4">
                    <h3 className="text-md font-bold text-gray-700 uppercase">Datos del Fiador</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.fiador.nombre}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.fiador.cc}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.fiador.telefono}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.fiador.direccionCasa}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.fiador.barrioCasa}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.fiador.direccionTrabajo}
                        </div>
                        <div className="border-b-2 border-gray-300 py-2 text-gray-800 min-h-[2rem]">
                            {visit.fiador.barrioTrabajo}
                        </div>
                    </div>
                </div>

                {/* Observaciones */}
                <div className="pt-4 border-t min-h-[3rem]">
                    <label className="text-xs font-semibold text-gray-600 mb-1 uppercase block">Observaciones</label>
                    <div className="w-full border-2 border-gray-300 rounded-lg p-3 min-h-[3rem] text-gray-800 whitespace-pre-wrap">
                        {visit.observaciones}
                    </div>
                </div>
            </div>
    );

    return (
        <div className="max-w-6xl mx-auto space-y-8 p-4 print:p-2 print:space-y-4 print:max-w-full">
            {/* Header Global */}
            <div className="flex justify-between items-center bg-white p-6 rounded-lg shadow-sm no-print">
                <h1 className="text-2xl font-bold text-gray-800">Gestión de Visitas</h1>
                <button
                    type="button"
                    className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-700 transition-colors"
                    onClick={() => window.print()}
                >
                    <Printer size={18} />
                    Imprimir Reporte
                </button>
            </div>

            {/* Formulario de Nueva Visita */}
            <div className="bg-white shadow-lg rounded-lg overflow-hidden no-print">
                <div className="px-8 py-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-gray-700 flex items-center gap-2">
                        {isEditing ? <Pencil size={20} /> : <PlusCircle size={20} />}
                        {isEditing ? 'Editar Visita' : 'Nueva Visita'}
                    </h2>
                    {isEditing && (
                        <button
                            type="button"
                            onClick={handleCancelEdit}
                            className="text-red-600 hover:text-red-800 flex items-center gap-1 font-semibold"
                        >
                            <X size={18} />
                            Cancelar Edición
                        </button>
                    )}
                </div>
                <form onSubmit={handleAddVisit} className="p-8 space-y-6">
                    {/* Fechas */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="flex flex-col">
                            <label className="text-sm font-semibold text-gray-600 mb-1 uppercase">Fecha Agendamiento</label>
                            <input
                                type="date"
                                name="fechaAgendamiento"
                                value={formData.fechaAgendamiento}
                                onChange={handleChange}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent transition-colors"
                                required
                            />
                        </div>
                        <div className="flex flex-col">
                            <label className="text-sm font-semibold text-gray-600 mb-1 uppercase">Fecha de la Visita</label>
                            <input
                                type="date"
                                name="fechaVisita"
                                value={formData.fechaVisita}
                                onChange={handleChange}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent transition-colors"
                                required
                            />
                        </div>
                    </div>

                    {/* Información del Préstamo */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-6">
                            <div className="flex flex-col">
                                <label className="text-sm font-semibold text-gray-600 mb-1 uppercase">Tipo de Préstamo</label>
                                <input
                                    type="text"
                                    name="tipoPrestamo"
                                    value={formData.tipoPrestamo}
                                    onChange={handleChange}
                                    className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent transition-colors"
                                    placeholder="Ej. Personal, Hipotecario..."
                                />
                            </div>
                            <div className="flex flex-col">
                                <label className="text-sm font-semibold text-gray-600 mb-1 uppercase">Valor del Préstamo</label>
                                <div className="relative">
                                    <span className="absolute left-0 top-2 text-gray-500">$</span>
                                    <input
                                        type="number"
                                        name="valorPrestamo"
                                        value={formData.valorPrestamo}
                                        onChange={handleChange}
                                        className="w-full border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 pl-4 bg-transparent transition-colors"
                                    />
                                </div>
                            </div>
                        </div>
                        <div className="space-y-6">
                            <div className="flex flex-col">
                                <label className="text-sm font-semibold text-gray-600 mb-1 uppercase">Número de Cliente</label>
                                <input
                                    type="text"
                                    name="numeroCliente"
                                    value={formData.numeroCliente}
                                    onChange={handleChange}
                                    className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent transition-colors"
                                />
                            </div>
                            <div className="flex flex-col">
                                <label className="text-sm font-semibold text-gray-600 mb-1 uppercase">Valor Cuota</label>
                                <div className="relative">
                                    <span className="absolute left-0 top-2 text-gray-500">$</span>
                                    <input
                                        type="number"
                                        name="valorCuota"
                                        value={formData.valorCuota}
                                        onChange={handleChange}
                                        className="w-full border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 pl-4 bg-transparent transition-colors"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Solicitante */}
                    <div className="space-y-4 border-t pt-4">
                        <h3 className="text-md font-bold text-gray-700 uppercase">Datos del Solicitante</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <input
                                type="text"
                                name="nombre"
                                placeholder="Nombre Completo"
                                value={formData.solicitante.nombre}
                                onChange={(e) => handleChange(e, 'solicitante')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <input
                                type="text"
                                name="cc"
                                placeholder="Cédula"
                                value={formData.solicitante.cc}
                                onChange={(e) => handleChange(e, 'solicitante')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <input
                                type="tel"
                                name="telefono"
                                placeholder="Teléfono"
                                value={formData.solicitante.telefono}
                                onChange={(e) => handleChange(e, 'solicitante')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <input
                                type="text"
                                name="direccionCasa"
                                placeholder="Dirección Casa"
                                value={formData.solicitante.direccionCasa}
                                onChange={(e) => handleChange(e, 'solicitante')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <div className="relative" ref={barriosRefSolicitanteCasa}>
                                <div className="relative">
                                    <input
                                        type="text"
                                        name="barrioCasa"
                                        placeholder="Barrio Casa"
                                        value={barrioSearchSolicitanteCasa}
                                        onChange={(e) => handleBarrioSearchChange(e, 'solicitante', 'barrioCasa')}
                                        onFocus={() => setShowBarriosSolicitanteCasa(true)}
                                        className="w-full border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent pr-8"
                                    />
                                    <Search className="absolute right-2 top-2.5 h-4 w-4 text-gray-400" />
                                </div>
                                {showBarriosSolicitanteCasa && (
                                    <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-auto">
                                        {filterBarrios(barrioSearchSolicitanteCasa).length > 0 ? (
                                            filterBarrios(barrioSearchSolicitanteCasa).map((barrio) => (
                                                <div
                                                    key={barrio}
                                                    className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                                                    onClick={() => handleBarrioSelect(barrio, 'solicitante', 'barrioCasa')}
                                                >
                                                    {barrio}
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-4 py-2 text-gray-500">No se encontraron barrios</div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <input
                                type="text"
                                name="direccionTrabajo"
                                placeholder="Dirección Trabajo"
                                value={formData.solicitante.direccionTrabajo}
                                onChange={(e) => handleChange(e, 'solicitante')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <div className="relative" ref={barriosRefSolicitanteTrabajo}>
                                <div className="relative">
                                    <input
                                        type="text"
                                        name="barrioTrabajo"
                                        placeholder="Barrio Trabajo"
                                        value={barrioSearchSolicitanteTrabajo}
                                        onChange={(e) => handleBarrioSearchChange(e, 'solicitante', 'barrioTrabajo')}
                                        onFocus={() => setShowBarriosSolicitanteTrabajo(true)}
                                        className="w-full border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent pr-8"
                                    />
                                    <Search className="absolute right-2 top-2.5 h-4 w-4 text-gray-400" />
                                </div>
                                {showBarriosSolicitanteTrabajo && (
                                    <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-auto">
                                        {filterBarrios(barrioSearchSolicitanteTrabajo).length > 0 ? (
                                            filterBarrios(barrioSearchSolicitanteTrabajo).map((barrio) => (
                                                <div
                                                    key={barrio}
                                                    className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                                                    onClick={() => handleBarrioSelect(barrio, 'solicitante', 'barrioTrabajo')}
                                                >
                                                    {barrio}
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-4 py-2 text-gray-500">No se encontraron barrios</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Fiador */}
                    <div className="space-y-4 border-t pt-4">
                        <h3 className="text-md font-bold text-gray-700 uppercase">Datos del Fiador</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <input
                                type="text"
                                name="nombre"
                                placeholder="Nombre Completo"
                                value={formData.fiador.nombre}
                                onChange={(e) => handleChange(e, 'fiador')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <input
                                type="text"
                                name="cc"
                                placeholder="Cédula"
                                value={formData.fiador.cc}
                                onChange={(e) => handleChange(e, 'fiador')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <input
                                type="tel"
                                name="telefono"
                                placeholder="Teléfono"
                                value={formData.fiador.telefono}
                                onChange={(e) => handleChange(e, 'fiador')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <input
                                type="text"
                                name="direccionCasa"
                                placeholder="Dirección Casa"
                                value={formData.fiador.direccionCasa}
                                onChange={(e) => handleChange(e, 'fiador')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <div className="relative" ref={barriosRefFiadorCasa}>
                                <div className="relative">
                                    <input
                                        type="text"
                                        name="barrioCasa"
                                        placeholder="Barrio Casa"
                                        value={barrioSearchFiadorCasa}
                                        onChange={(e) => handleBarrioSearchChange(e, 'fiador', 'barrioCasa')}
                                        onFocus={() => setShowBarriosFiadorCasa(true)}
                                        className="w-full border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent pr-8"
                                    />
                                    <Search className="absolute right-2 top-2.5 h-4 w-4 text-gray-400" />
                                </div>
                                {showBarriosFiadorCasa && (
                                    <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-auto">
                                        {filterBarrios(barrioSearchFiadorCasa).length > 0 ? (
                                            filterBarrios(barrioSearchFiadorCasa).map((barrio) => (
                                                <div
                                                    key={barrio}
                                                    className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                                                    onClick={() => handleBarrioSelect(barrio, 'fiador', 'barrioCasa')}
                                                >
                                                    {barrio}
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-4 py-2 text-gray-500">No se encontraron barrios</div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <input
                                type="text"
                                name="direccionTrabajo"
                                placeholder="Dirección Trabajo"
                                value={formData.fiador.direccionTrabajo}
                                onChange={(e) => handleChange(e, 'fiador')}
                                className="border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent"
                            />
                            <div className="relative" ref={barriosRefFiadorTrabajo}>
                                <div className="relative">
                                    <input
                                        type="text"
                                        name="barrioTrabajo"
                                        placeholder="Barrio Trabajo"
                                        value={barrioSearchFiadorTrabajo}
                                        onChange={(e) => handleBarrioSearchChange(e, 'fiador', 'barrioTrabajo')}
                                        onFocus={() => setShowBarriosFiadorTrabajo(true)}
                                        className="w-full border-b-2 border-gray-300 focus:border-blue-500 outline-none py-2 bg-transparent pr-8"
                                    />
                                    <Search className="absolute right-2 top-2.5 h-4 w-4 text-gray-400" />
                                </div>
                                {showBarriosFiadorTrabajo && (
                                    <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-auto">
                                        {filterBarrios(barrioSearchFiadorTrabajo).length > 0 ? (
                                            filterBarrios(barrioSearchFiadorTrabajo).map((barrio) => (
                                                <div
                                                    key={barrio}
                                                    className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
                                                    onClick={() => handleBarrioSelect(barrio, 'fiador', 'barrioTrabajo')}
                                                >
                                                    {barrio}
                                                </div>
                                            ))
                                        ) : (
                                            <div className="px-4 py-2 text-gray-500">No se encontraron barrios</div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Observaciones */}
                    <div className="pt-4 border-t">
                        <textarea
                            name="observaciones"
                            placeholder="Observaciones..."
                            value={formData.observaciones}
                            onChange={handleChange}
                            rows="3"
                            className="w-full border-2 border-gray-300 rounded-lg p-3 focus:border-blue-500 outline-none transition-colors"
                        ></textarea>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        {isEditing && (
                            <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="flex items-center gap-2 px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors shadow-sm"
                            >
                                <X size={20} />
                                Cancelar
                            </button>
                        )}
                        <button
                            type="submit"
                            className={`flex items-center gap-2 px-6 py-3 ${isEditing ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'} text-white rounded-lg transition-colors shadow-md`}
                        >
                            {isEditing ? <Save size={20} /> : <PlusCircle size={20} />}
                            {isEditing ? 'Actualizar Visita' : 'Agregar a la Lista'}
                        </button>
                    </div>
                </form>
            </div>

            {/* Lista de Visitas Agendadas */}
            <div className="space-y-6 print:space-y-3 print:text-xs">
                {/* Pestañas por estado de la decisión */}
                <div className="flex flex-wrap justify-center gap-2 no-print">
                    {[
                        { id: 'pendiente', label: 'Pendientes', count: visitasPendientes.length, icon: Clock, activo: 'bg-gray-800 text-white border-gray-800' },
                        { id: 'aprobada', label: 'Aprobadas', count: visitasAprobadas.length, icon: CheckCircle, activo: 'bg-green-600 text-white border-green-600' },
                        { id: 'rechazada', label: 'No aprobadas', count: visitasRechazadas.length, icon: XCircle, activo: 'bg-red-600 text-white border-red-600' }
                    ].map(({ id, label, count, icon: Icon, activo }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => setTabActiva(id)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 font-semibold transition-colors ${tabActiva === id ? activo : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                        >
                            <Icon size={18} />
                            {label} ({count})
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="text-center py-12 bg-white rounded-lg border-2 border-dashed border-gray-300 no-print">
                        <p className="text-gray-500 text-lg">Cargando visitas...</p>
                    </div>
                ) : tabActiva === 'aprobada' ? (
                    visitasAprobadas.length === 0 ? (
                        <div className="text-center py-12 bg-white rounded-lg border-2 border-dashed border-gray-300">
                            <p className="text-gray-500 text-lg">No hay visitas aprobadas.</p>
                        </div>
                    ) : (
                        <div className="bg-white shadow-md rounded-lg overflow-x-auto border border-gray-200">
                            <table className="min-w-full text-sm">
                                <thead className="bg-green-50 text-green-900 text-left text-xs uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Solicitante</th>
                                        <th className="px-4 py-3">Cédula</th>
                                        <th className="px-4 py-3">Teléfono</th>
                                        <th className="px-4 py-3">Fecha visita</th>
                                        <th className="px-4 py-3">Préstamo</th>
                                        <th className="px-4 py-3">Cartera</th>
                                        <th className="px-4 py-3">Aprobada</th>
                                        <th className="px-4 py-3 no-print"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {visitasAprobadas.map(visit => (
                                        <tr key={visit._id || visit.id} className="hover:bg-gray-50">
                                            <td className="px-4 py-3 font-semibold text-gray-800">{visit.solicitante.nombre}</td>
                                            <td className="px-4 py-3">{visit.solicitante.cc}</td>
                                            <td className="px-4 py-3">{visit.solicitante.telefono}</td>
                                            <td className="px-4 py-3">{formatearFechaVisual(visit.fechaVisita)}</td>
                                            <td className="px-4 py-3">{visit.valorPrestamo ? `$ ${Number(visit.valorPrestamo).toLocaleString('es-CO')}` : ''}</td>
                                            <td className="px-4 py-3">
                                                <span className="px-2 py-1 rounded-full bg-green-100 text-green-800 font-bold text-xs">{visit.carteraAsignada}</span>
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {visit.fechaDecision ? new Date(visit.fechaDecision).toLocaleDateString('es-CO') : ''}
                                                {visit.decididoPorNombre && <div className="text-xs text-gray-400">{visit.decididoPorNombre}</div>}
                                            </td>
                                            <td className="px-4 py-3 no-print whitespace-nowrap">
                                                <button
                                                    onClick={() => setVisitaDetalle(visit)}
                                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                                                    title="Ver detalle"
                                                >
                                                    <Eye size={18} />
                                                </button>
                                                <button
                                                    onClick={() => openCarteraModal(visit)}
                                                    className="p-2 text-green-600 hover:bg-green-50 rounded-full transition-colors"
                                                    title="Abrir formulario de cliente"
                                                >
                                                    <UserPlus size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )
                ) : tabActiva === 'rechazada' ? (
                    visitasRechazadas.length === 0 ? (
                        <div className="text-center py-12 bg-white rounded-lg border-2 border-dashed border-gray-300">
                            <p className="text-gray-500 text-lg">No hay visitas no aprobadas.</p>
                        </div>
                    ) : (
                        <div className="bg-white shadow-md rounded-lg overflow-x-auto border border-gray-200">
                            <table className="min-w-full text-sm">
                                <thead className="bg-red-50 text-red-900 text-left text-xs uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Solicitante</th>
                                        <th className="px-4 py-3">Cédula</th>
                                        <th className="px-4 py-3">Teléfono</th>
                                        <th className="px-4 py-3">Fecha visita</th>
                                        <th className="px-4 py-3">Razón / causa</th>
                                        <th className="px-4 py-3">Decidida</th>
                                        <th className="px-4 py-3 no-print"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {visitasRechazadas.map(visit => (
                                        <tr key={visit._id || visit.id} className="hover:bg-gray-50 align-top">
                                            <td className="px-4 py-3 font-semibold text-gray-800">{visit.solicitante.nombre}</td>
                                            <td className="px-4 py-3">{visit.solicitante.cc}</td>
                                            <td className="px-4 py-3">{visit.solicitante.telefono}</td>
                                            <td className="px-4 py-3">{formatearFechaVisual(visit.fechaVisita)}</td>
                                            <td className="px-4 py-3 text-red-800 whitespace-pre-wrap max-w-md">{visit.motivoRechazo}</td>
                                            <td className="px-4 py-3 text-gray-600">
                                                {visit.fechaDecision ? new Date(visit.fechaDecision).toLocaleDateString('es-CO') : ''}
                                                {visit.decididoPorNombre && <div className="text-xs text-gray-400">{visit.decididoPorNombre}</div>}
                                            </td>
                                            <td className="px-4 py-3 no-print whitespace-nowrap">
                                                <button
                                                    onClick={() => setVisitaDetalle(visit)}
                                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                                                    title="Ver detalle"
                                                >
                                                    <Eye size={18} />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteVisit(visit._id || visit.id)}
                                                    className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                                    title="Eliminar"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )
                ) : visitasPendientes.length === 0 ? (
                    <div className="text-center py-12 bg-white rounded-lg border-2 border-dashed border-gray-300 no-print">
                        <p className="text-gray-500 text-lg">No hay visitas pendientes.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-8 print:gap-4">
                        {visitasPendientes.map((visit, index) => {
                            const visitId = visit._id || visit.id;
                            return (
                                <div key={visitId} className="bg-white shadow-md rounded-lg overflow-hidden border border-gray-200 break-inside-avoid print:shadow-none print:border print:mb-2 print:page-break-inside-avoid">
                                    {/* Encabezado similar al formulario */}
                                    <div className="px-8 py-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center print:px-4 print:py-2">
                                        <h3 className="text-lg font-bold text-gray-700 flex items-center gap-2">
                                            <span>Visita #{index + 1}</span>
                                            <span className="text-sm font-normal text-gray-500">- {visit.solicitante.nombre}</span>
                                        </h3>
                                        <div className="flex gap-2 no-print">
                                            <button
                                                onClick={() => handleEditVisit(visit)}
                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                                                title="Editar"
                                            >
                                                <Pencil size={20} />
                                            </button>
                                            <button
                                                onClick={() => openCarteraModal(visit)}
                                                className="flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 rounded-full transition-colors"
                                                title="Aprobar y añadir a una cartera"
                                            >
                                                <CheckCircle size={18} />
                                                Aprobar
                                            </button>
                                            <button
                                                onClick={() => openRechazoModal(visit)}
                                                className="flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-full transition-colors"
                                                title="No aprobar"
                                            >
                                                <XCircle size={18} />
                                                No aprobar
                                            </button>
                                            <button
                                                onClick={() => handleDeleteVisit(visitId)}
                                                className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                                title="Eliminar"
                                            >
                                                <Trash2 size={20} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Cuerpo con formato similar al formulario de Nueva Visita */}
                                    {renderCuerpoVisita(visit)}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal de Aprobación: cartera -> modalidad -> casilla */}
            {showCarteraModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center p-4 z-50 overflow-y-auto no-print">
                    <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full my-8 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-green-50">
                            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                <CheckCircle className="text-green-600" size={22} />
                                {estadoDe(selectedVisit || {}) === 'aprobada' ? 'Añadir cliente aprobado' : 'Aprobar visita'}
                            </h3>
                            <button
                                onClick={cerrarCarteraModal}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>
                        <div className="p-6 space-y-6">
                            {selectedVisit?.solicitante?.nombre && (
                                <p className="text-gray-700">
                                    Cliente: <span className="font-semibold">{selectedVisit.solicitante.nombre}</span>
                                </p>
                            )}

                            {/* Paso 1: Cartera */}
                            <div>
                                <h4 className="text-sm font-bold text-gray-700 uppercase mb-2">1. Enviar a cartera</h4>
                                {carterasAprobables.length === 0 ? (
                                    <p className="text-sm text-gray-500">Cargando carteras...</p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        {carterasAprobables.map(c => {
                                            const bloqueada = estadoDe(selectedVisit || {}) === 'aprobada' && c.nombre !== selectedVisit?.carteraAsignada;
                                            return (
                                                <button
                                                    key={c.nombre}
                                                    type="button"
                                                    disabled={bloqueada || guardandoDecision}
                                                    onClick={() => elegirCartera(c.nombre)}
                                                    className={`flex items-center gap-3 p-3 border-2 rounded-lg transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed ${COLOR_CARTERA[c.nombre] || 'border-gray-200 bg-gray-50'} ${aprobCartera === c.nombre ? 'ring-2 ring-offset-1 ring-gray-800' : ''}`}
                                                >
                                                    <Briefcase className="h-5 w-5 shrink-0" />
                                                    <div>
                                                        <div className="font-bold">Cartera {c.nombre}</div>
                                                        <div className="text-xs opacity-80">{c.ciudad}</div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Paso 2: Modalidad */}
                            {aprobCartera && (
                                <div>
                                    <h4 className="text-sm font-bold text-gray-700 uppercase mb-2">2. Modalidad en {aprobCartera}</h4>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        {modalidadesCartera.map(m => (
                                            <button
                                                key={m.tipo}
                                                type="button"
                                                onClick={() => elegirModalidad(m.tipo)}
                                                className={`p-3 border-2 rounded-lg text-left transition-all ${aprobTipoPago === m.tipo ? 'border-gray-800 bg-gray-800 text-white' : 'border-gray-200 bg-white hover:border-gray-400'}`}
                                            >
                                                <div className="font-bold">{ETIQUETA_TIPO[m.tipo] || m.tipo}</div>
                                                <div className={`text-xs ${aprobTipoPago === m.tipo ? 'text-gray-200' : 'text-gray-500'}`}>
                                                    Sección {m.seccion} · {m.capacidad} casillas
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Paso 3: Casilla */}
                            {aprobTipoPago && (
                                <div>
                                    <h4 className="text-sm font-bold text-gray-700 uppercase mb-2">
                                        3. Casilla libre ({ETIQUETA_TIPO[aprobTipoPago]} · {aprobCartera})
                                        {!cargandoPosiciones && posicionesLibres.length > 0 && (
                                            <span className="ml-2 font-normal normal-case text-gray-500">{posicionesLibres.length} disponibles</span>
                                        )}
                                    </h4>
                                    {cargandoPosiciones ? (
                                        <p className="text-sm text-gray-500">Cargando casillas libres...</p>
                                    ) : errorPosiciones ? (
                                        <p className="text-sm text-red-600">{errorPosiciones}</p>
                                    ) : (
                                        <div className="grid grid-cols-6 sm:grid-cols-10 gap-2 max-h-56 overflow-y-auto p-1">
                                            {posicionesLibres.map(p => (
                                                <button
                                                    key={p}
                                                    type="button"
                                                    onClick={() => setAprobPosicion(p)}
                                                    className={`py-2 rounded-md border text-sm font-semibold transition-colors ${aprobPosicion === p ? 'bg-green-600 border-green-700 text-white' : 'bg-white border-gray-300 hover:bg-green-50 hover:border-green-400'}`}
                                                >
                                                    {p}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-3 pt-2 border-t">
                                <p className="text-sm text-gray-600 pt-3">
                                    {aprobCartera && aprobTipoPago && aprobPosicion
                                        ? <>Quedará en <b>{aprobCartera}</b> · <b>{ETIQUETA_TIPO[aprobTipoPago]}</b> · casilla <b>#{aprobPosicion}</b></>
                                        : 'Elige cartera, modalidad y casilla.'}
                                </p>
                                <div className="flex justify-end gap-3 pt-3">
                                    <button
                                        type="button"
                                        onClick={cerrarCarteraModal}
                                        className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!aprobCartera || !aprobTipoPago || !aprobPosicion || guardandoDecision}
                                        onClick={handleConfirmarAprobacion}
                                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <UserPlus size={18} />
                                        {guardandoDecision ? 'Guardando...' : 'Continuar al formulario'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Ver Detalle (visitas aprobadas / no aprobadas) */}
            {visitaDetalle && (
                <div
                    className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center p-4 z-50 overflow-y-auto no-print"
                    onClick={() => setVisitaDetalle(null)}
                >
                    <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full my-8 overflow-hidden" onClick={(e) => e.stopPropagation()}>
                        <div className={`px-6 py-4 border-b flex justify-between items-center ${visitaDetalle.estadoDecision === 'aprobada' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                {visitaDetalle.estadoDecision === 'aprobada'
                                    ? <CheckCircle className="text-green-600" size={22} />
                                    : <XCircle className="text-red-600" size={22} />}
                                Detalle de la visita - {visitaDetalle.solicitante.nombre}
                            </h3>
                            <button
                                onClick={() => setVisitaDetalle(null)}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>

                        {/* Resultado de la decisión */}
                        <div className={`mx-8 mt-6 p-4 rounded-lg border-2 text-sm ${visitaDetalle.estadoDecision === 'aprobada' ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                    <span className="text-xs font-semibold text-gray-600 uppercase block">Decisión</span>
                                    <span className={`font-bold ${visitaDetalle.estadoDecision === 'aprobada' ? 'text-green-800' : 'text-red-800'}`}>
                                        {visitaDetalle.estadoDecision === 'aprobada' ? `Aprobada - Cartera ${visitaDetalle.carteraAsignada}` : 'No aprobada'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs font-semibold text-gray-600 uppercase block">Fecha de la decisión</span>
                                    {visitaDetalle.fechaDecision ? new Date(visitaDetalle.fechaDecision).toLocaleString('es-CO') : '-'}
                                </div>
                                <div>
                                    <span className="text-xs font-semibold text-gray-600 uppercase block">Decidida por</span>
                                    {visitaDetalle.decididoPorNombre || '-'}
                                </div>
                            </div>
                            {visitaDetalle.estadoDecision === 'rechazada' && (
                                <div className="mt-3">
                                    <span className="text-xs font-semibold text-gray-600 uppercase block">Razón / causa</span>
                                    <p className="text-red-900 whitespace-pre-wrap">{visitaDetalle.motivoRechazo}</p>
                                </div>
                            )}
                        </div>

                        {renderCuerpoVisita(visitaDetalle)}
                    </div>
                </div>
            )}

            {/* Modal de No Aprobación */}
            {showRechazoModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 no-print">
                    <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-red-50">
                            <h3 className="text-lg font-bold text-red-800">No aprobar visita</h3>
                            <button
                                onClick={() => setShowRechazoModal(false)}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>
                        <div className="p-6 space-y-4">
                            <p className="text-gray-600">
                                {selectedVisit?.solicitante?.nombre && <span className="font-semibold">{selectedVisit.solicitante.nombre}: </span>}
                                escribe la razón o causa por la que no se aprueba.
                            </p>
                            <textarea
                                value={motivoRechazo}
                                onChange={(e) => setMotivoRechazo(e.target.value)}
                                rows="4"
                                autoFocus
                                placeholder="Ej. No tiene fiador válido, dirección no verificada, reportado..."
                                className="w-full border-2 border-gray-300 rounded-lg p-3 focus:border-red-500 outline-none transition-colors"
                            ></textarea>
                            <div className="flex justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowRechazoModal(false)}
                                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    disabled={!motivoRechazo.trim() || guardandoDecision}
                                    onClick={handleConfirmarRechazo}
                                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <XCircle size={18} />
                                    {guardandoDecision ? 'Guardando...' : 'Confirmar'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Visitas;
