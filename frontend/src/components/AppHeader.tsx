import React, { useEffect, useRef, useState } from 'react';
import { Offcanvas } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBars, faSeedling } from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../contexts/AuthContext';
import BuscaGlobal from './BuscaGlobal';
import { TIPO_USUARIO_LABEL } from '../types';
import '../styles/header.css';

interface NavItem {
    to: string;
    label: string;
    adminOnly?: boolean;
}

// Novos módulos (estufas, espécies, semeaduras...) entram aqui
const NAV_ITEMS: NavItem[] = [
    { to: '/', label: 'Início' },
    { to: '/estufas', label: 'Estufas' },
    { to: '/especies', label: 'Espécies' },
    { to: '/semeaduras', label: 'Semeaduras' },
    { to: '/inventario', label: 'Inventário' },
    { to: '/usuarios', label: 'Usuários', adminOnly: true },
];

const AppHeader: React.FC = () => {
    const { usuario, logout, isAdmin } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [menuCelularAberto, setMenuCelularAberto] = useState(false); // RF55
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handle = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handle);
        return () => document.removeEventListener('mousedown', handle);
    }, []);

    // Fecha o menu do celular ao trocar de página
    useEffect(() => {
        setMenuCelularAberto(false);
    }, [location.pathname]);

    const isActive = (path: string) =>
        path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

    const initials = usuario?.nome
        ? usuario.nome.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()
        : 'U';

    const itens = NAV_ITEMS.filter(item => !item.adminOnly || isAdmin);

    const sair = () => {
        setUserMenuOpen(false);
        setMenuCelularAberto(false);
        logout();
        navigate('/login');
    };

    return (
        <header className="app-header">
            {/* RF55: no celular, o menu fica recolhido neste botão */}
            <button type="button" className="header-menu-btn" aria-label="Abrir menu" onClick={() => setMenuCelularAberto(true)}>
                <FontAwesomeIcon icon={faBars} />
            </button>

            <Link to="/" className="header-brand">
                <div className="header-logo-icon"><FontAwesomeIcon icon={faSeedling} /></div>
                <div className="header-brand-text">
                    <span className="header-brand-name">Horto Web</span>
                    <span className="header-brand-tagline">Gestão digital para hortos botânicos</span>
                </div>
            </Link>

            <nav className="header-nav">
                {itens.map(item => (
                    <Link
                        key={item.to}
                        to={item.to}
                        className={`hn-link${isActive(item.to) ? ' active' : ''}`}
                    >
                        {item.label}
                    </Link>
                ))}
            </nav>

            <div className="header-right">
                <BuscaGlobal />
                <div className="header-user" ref={menuRef}>
                    <button
                        className="header-avatar-btn"
                        onClick={() => setUserMenuOpen(o => !o)}
                        aria-label="Menu do usuário"
                    >
                        <span className="header-avatar">{initials}</span>
                    </button>
                    {userMenuOpen && (
                        <div className="header-user-dropdown">
                            <div className="hud-info">
                                <span className="hud-name">{usuario?.nome ?? 'Usuário'}</span>
                                <span className="hud-sub">
                                    {usuario?.login}{usuario ? ` · ${TIPO_USUARIO_LABEL[usuario.tipo]}` : ''}
                                </span>
                            </div>
                            <div className="hud-divider" />
                            <Link to="/perfil" className="hud-item" onClick={() => setUserMenuOpen(false)}>
                                Meu perfil
                            </Link>
                            {/* RF70: no menu do usuário (o menu principal já está no limite de espaço) */}
                            {isAdmin && (
                                <Link to="/historico" className="hud-item" onClick={() => setUserMenuOpen(false)}>
                                    Histórico de ações
                                </Link>
                            )}
                            <div className="hud-divider" />
                            <button className="hud-logout" onClick={sair}>
                                Sair
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <Offcanvas show={menuCelularAberto} onHide={() => setMenuCelularAberto(false)} placement="start" className="menu-celular">
                <Offcanvas.Header closeButton>
                    <Offcanvas.Title>
                        <span className="header-logo-icon d-inline-flex me-2"><FontAwesomeIcon icon={faSeedling} /></span>
                        Horto Web
                    </Offcanvas.Title>
                </Offcanvas.Header>
                <Offcanvas.Body className="d-flex flex-column">
                    <nav className="menu-celular-links">
                        {itens.map(item => (
                            <Link key={item.to} to={item.to} className={`menu-celular-link${isActive(item.to) ? ' active' : ''}`}>
                                {item.label}
                            </Link>
                        ))}
                        {isAdmin && (
                            <Link to="/historico" className={`menu-celular-link${isActive('/historico') ? ' active' : ''}`}>
                                Histórico de ações
                            </Link>
                        )}
                    </nav>
                    <div className="menu-celular-usuario">
                        <div className="hud-name">{usuario?.nome ?? 'Usuário'}</div>
                        <div className="hud-sub mb-2">
                            {usuario?.login}{usuario ? ` · ${TIPO_USUARIO_LABEL[usuario.tipo]}` : ''}
                        </div>
                        <Link to="/perfil" className="menu-celular-link">Meu perfil</Link>
                        <button type="button" className="menu-celular-link menu-celular-sair" onClick={sair}>Sair</button>
                    </div>
                </Offcanvas.Body>
            </Offcanvas>
        </header>
    );
};

export default AppHeader;
