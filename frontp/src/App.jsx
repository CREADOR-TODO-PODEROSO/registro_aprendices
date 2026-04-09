import { useState, useEffect } from 'react';

const API_URL = 'http://localhost:3000/api/aprendices';

function App() {
  const [fichas, setFichas] = useState([]);
  const [aprendices, setAprendices] = useState([]);
  
  // Individual form state
  const [formData, setFormData] = useState({
    tipo_documento: '',
    numero_documento: '',
    nombres: '',
    apellidos: '',
    email: '',
    telefono: '',
    numero_ficha: ''
  });
  
  // UI states
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  
  // Masive form state
  const [file, setFile] = useState(null);
  const [masiveLoading, setMasiveLoading] = useState(false);
  const [masiveResult, setMasiveResult] = useState(null);

  // Inicializar datos
  useEffect(() => {
    fetchFichas();
    fetchAprendices();
  }, []);

  const fetchFichas = async () => {
    try {
      const resp = await fetch(`${API_URL}/fichas-activas`);
      const data = await resp.json();
      if (data.ok) setFichas(data.data);
    } catch (error) {
      console.error('Error cargando fichas:', error);
    }
  };

  const fetchAprendices = async () => {
    try {
      const resp = await fetch(API_URL);
      const data = await resp.json();
      if (data.ok) setAprendices(data.data);
    } catch (error) {
      console.error('Error cargando aprendices:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleIndividualSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMensaje(null);
    try {
      const resp = await fetch(`${API_URL}/registro`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await resp.json();
      
      if (resp.ok) {
        setMensaje({ type: 'success', text: 'Aprendiz registrado exitosamente' });
        setFormData({
          tipo_documento: '', numero_documento: '', nombres: '', 
          apellidos: '', email: '', telefono: '', numero_ficha: ''
        });
        fetchAprendices(); // Refrescar tabla
      } else {
        setMensaje({ type: 'error', text: data.error || 'Error al registrar' });
      }
    } catch (error) {
      setMensaje({ type: 'error', text: 'Error de conexion con el servidor' });
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
    }
  };

  const handleMasiveSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;
    
    setMasiveLoading(true);
    setMasiveResult(null);
    
    const fd = new FormData();
    fd.append('archivo', file);
    
    try {
      const resp = await fetch(`${API_URL}/registro-masivo`, {
        method: 'POST',
        body: fd
      });
      const data = await resp.json();
      setMasiveResult(data);
      if (data.exitosos > 0) {
        fetchAprendices(); // Refrescar si hubo exitos
      }
    } catch (error) {
      setMasiveResult({ 
        ok: false, 
        error: 'Error de conexion con el servidor. ¿Está ejecutándose en el puerto 3000?' 
      });
    } finally {
      setMasiveLoading(false);
      setFile(null); // Reset archivo
      // Reset input type file UI
      const fileInput = document.getElementById('excel-upload');
      if (fileInput) fileInput.value = '';
    }
  };

  return (
    <div className="app-container">
      <h1 className="main-title">Registro de Aprendices</h1>
      
      <div className="sections-grid">
        
        {/* === FORMULARIO INDIVIDUAL === */}
        <section className="card">
          <h2>Registro Individual</h2>
          
          {mensaje && (
            <div className={`alert ${mensaje.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              {mensaje.text}
            </div>
          )}
          
          <form onSubmit={handleIndividualSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Tipo Documento *</label>
                <select name="tipo_documento" className="form-control" value={formData.tipo_documento} onChange={handleInputChange} required>
                  <option value="">Seleccione...</option>
                  <option value="CC">Cedula (CC)</option>
                  <option value="TI">Tarjeta de Identidad (TI)</option>
                  <option value="CE">Cedula Extranjeria (CE)</option>
                </select>
              </div>
              <div className="form-group">
                <label>Numero Documento *</label>
                <input type="text" name="numero_documento" className="form-control" value={formData.numero_documento} onChange={handleInputChange} required />
              </div>
            </div>
            
            <div className="form-row">
              <div className="form-group">
                <label>Nombres *</label>
                <input type="text" name="nombres" className="form-control" value={formData.nombres} onChange={handleInputChange} required />
              </div>
              <div className="form-group">
                <label>Apellidos *</label>
                <input type="text" name="apellidos" className="form-control" value={formData.apellidos} onChange={handleInputChange} required />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Email *</label>
                <input type="email" name="email" className="form-control" value={formData.email} onChange={handleInputChange} required />
              </div>
              <div className="form-group">
                <label>Teléfono (Opcional)</label>
                <input type="text" name="telefono" className="form-control" value={formData.telefono} onChange={handleInputChange} />
              </div>
            </div>

            <div className="form-group">
              <label>Ficha Formativa (Debe estar activa) *</label>
              <select name="numero_ficha" className="form-control" value={formData.numero_ficha} onChange={handleInputChange} required>
                <option value="">Seleccione Ficha...</option>
                {fichas.map(f => (
                  <option key={f.id_grupo} value={f.numero_ficha}>
                    Ficha {f.numero_ficha} - {f.programa}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Registrando...' : 'Registrar Aprendiz'}
            </button>
          </form>
        </section>

        {/* === REGISTRO MASIVO === */}
        <section className="card">
          <h2>Carga Masiva (Excel)</h2>
          <p style={{marginBottom: '1rem', color: 'var(--text-muted)', fontSize: '0.9rem'}}>
            Sube un archivo .xlsx con las columnas: <br/>
            <strong>tipo_documento, numero_documento, nombres, apellidos, email, numero_ficha</strong>, telefono.
          </p>
          
          <form onSubmit={handleMasiveSubmit}>
            <div className="file-upload-wrapper">
              <div style={{color: 'var(--primary)', fontWeight: '600', fontSize: '1.1rem'}}>
                {file ? file.name : 'Arrastra o haz clic para subir Excel (.xlsx)'}
              </div>
              <input 
                id="excel-upload"
                type="file" 
                accept=".xlsx, .xls" 
                onChange={handleFileChange}
              />
            </div>
            
            <button type="submit" className="btn btn-secondary" disabled={masiveLoading || !file}>
              {masiveLoading ? 'Procesando archivo...' : 'Registrar por Lote'}
            </button>
          </form>

          {masiveResult && (
              <div className="results-modal">
                <h4>Resultados de Carga</h4>
                {masiveResult.error ? (
                  <p className="error-text">{masiveResult.error}</p>
                ) : (
                  <>
                    <p>Total: {masiveResult.total} | <span className="success-text">Exitos: {masiveResult.exitosos}</span> | <span className="error-text">Fallos: {masiveResult.fallidos}</span></p>
                    <ul className="results-list">
                      {masiveResult.resultados && masiveResult.resultados.map((r, i) => (
                        <li key={i}>
                          Fila {r.fila}: {r.numero_documento} - {r.ok ? 
                            <span className="success-text"> OK</span> : 
                            <span className="error-text"> {r.error}</span>
                          }
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
          )}
        </section>
      </div>

      {/* === LISTA DE USUARIOS REGISTRADOS === */}
      <section className="card">
        <h2>Aprendices Registrados en el Sistema</h2>
        <div className="table-container">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Doc.</th>
                <th>Nombre Completo</th>
                <th>Email</th>
                <th>Ficha</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {aprendices.length === 0 ? (
                <tr>
                  <td colSpan="5" style={{textAlign: 'center', color: 'var(--text-muted)'}}>No hay aprendices registrados aun</td>
                </tr>
              ) : (
                aprendices.map(a => (
                  <tr key={a.id_persona}>
                    <td><strong>{a.tipo_documento}</strong> {a.numero_documento}</td>
                    <td>{a.nombres} {a.apellidos}</td>
                    <td>{a.email}</td>
                    <td>{a.numero_ficha ? <span className="badge">{a.numero_ficha}</span> : <span style={{color: '#9CA3AF'}}>Sin Ficha</span>}</td>
                    <td>
                        <span style={{color: a.estado_formativo === 'EN_FORMACION' ? 'var(--secondary)' : 'inherit'}}>
                          {a.estado_formativo?.replace('_', ' ')}
                        </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      
    </div>
  );
}

export default App;
