import { Routes, Route } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute from './components/AdminRoute'
import Layout from './components/Layout'

// Páginas públicas
import Login from './pages/Login'
import NotFound from './pages/NotFound'

// Páginas protegidas
import Inicio from './pages/Inicio'
import MeuPerfil from './pages/MeuPerfil'
import Usuarios from './pages/Usuarios'
import UsuarioForm from './pages/UsuarioForm'
import UsuarioSenha from './pages/UsuarioSenha'
import Estufas from './pages/Estufas'
import EstufaForm from './pages/EstufaForm'
import EstufaDetalhe from './pages/EstufaDetalhe'
import Especies from './pages/Especies'
import EspecieDetalhe from './pages/EspecieDetalhe'
import EspecieForm from './pages/EspecieForm'
import Itens from './pages/Itens'
import ItemForm from './pages/ItemForm'
import Semeaduras from './pages/Semeaduras'
import SemeaduraForm from './pages/SemeaduraForm'
import SemeaduraDetalhe from './pages/SemeaduraDetalhe'
import ItemDetalhe from './pages/ItemDetalhe'
import Historico from './pages/Historico'

function App() {
    return (
        <Routes>
            {/* Rotas públicas */}
            <Route path="/login" element={<Login />} />

            {/* Rotas protegidas: todos os usuários autenticados */}
            <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route index element={<Inicio />} />
                <Route path="perfil" element={<MeuPerfil />} />

                {/* Estufas — leitura para todos, cadastro e edição para o administrador */}
                <Route path="estufas"            element={<Estufas />} />
                <Route path="estufas/nova"       element={<AdminRoute><EstufaForm /></AdminRoute>} />
                <Route path="estufas/:id"        element={<EstufaDetalhe />} />
                <Route path="estufas/:id/editar" element={<AdminRoute><EstufaForm /></AdminRoute>} />

                {/* Espécies — leitura para todos, cadastro e edição para o administrador */}
                <Route path="especies"            element={<Especies />} />
                <Route path="especies/nova"       element={<AdminRoute><EspecieForm /></AdminRoute>} />

                {/* Semeaduras — leitura para todos, cadastro para o administrador */}
                <Route path="semeaduras"      element={<Semeaduras />} />
                <Route path="semeaduras/nova" element={<AdminRoute><SemeaduraForm /></AdminRoute>} />
                <Route path="semeaduras/:id"  element={<SemeaduraDetalhe />} />

                {/* Inventário — leitura para todos, cadastro e edição para o administrador */}
                <Route path="inventario"            element={<Itens />} />
                <Route path="inventario/novo"       element={<AdminRoute><ItemForm /></AdminRoute>} />
                <Route path="inventario/:id"        element={<ItemDetalhe />} />
                <Route path="inventario/:id/editar" element={<AdminRoute><ItemForm /></AdminRoute>} />
                <Route path="especies/:id"        element={<EspecieDetalhe />} />
                <Route path="especies/:id/editar" element={<AdminRoute><EspecieForm /></AdminRoute>} />

                {/* Usuários — Administrador */}
                <Route path="usuarios"            element={<AdminRoute><Usuarios /></AdminRoute>} />
                <Route path="usuarios/novo"       element={<AdminRoute><UsuarioForm /></AdminRoute>} />
                <Route path="usuarios/:id/editar" element={<AdminRoute><UsuarioForm /></AdminRoute>} />
                <Route path="usuarios/:id/senha"  element={<AdminRoute><UsuarioSenha /></AdminRoute>} />

                {/* Histórico de ações (RF70) — Administrador */}
                <Route path="historico" element={<AdminRoute><Historico /></AdminRoute>} />

                <Route path="*" element={<NotFound />} />
            </Route>
        </Routes>
    )
}

export default App
