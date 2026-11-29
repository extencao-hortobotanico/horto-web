import React, { useRef, useState } from 'react';
import { Button, Spinner } from 'react-bootstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCamera, faImage } from '@fortawesome/free-solid-svg-icons';
import { prepararImagem, temTelaDeToque } from '../utils/imagem';

interface Props {
    /** Recebe a foto já preparada para o envio (reduzida, em JPEG). */
    onSelecionar: (arquivo: File) => void;
    onErro: (mensagem: string) => void;
    /** Texto do botão de galeria (ex.: "Adicionar foto"). */
    rotulo?: string;
    disabled?: boolean;
    size?: 'sm' | 'lg';
}

/**
 * RF47/RF48: botões para escolher uma foto da galeria e, no celular, tirar com a câmera.
 * A foto escolhida é reduzida no navegador antes de ir para o servidor (fotos de celular passam de 5 MB).
 */
const SeletorFoto: React.FC<Props> = ({ onSelecionar, onErro, rotulo = 'Escolher foto', disabled, size }) => {
    const galeria = useRef<HTMLInputElement>(null);
    const camera = useRef<HTMLInputElement>(null);
    const [processando, setProcessando] = useState(false);
    const celular = temTelaDeToque();

    const escolher = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const arquivo = e.target.files?.[0];
        e.target.value = ''; // permite escolher a mesma foto de novo
        if (!arquivo) return;
        setProcessando(true);
        try {
            onSelecionar(await prepararImagem(arquivo));
        } catch (err) {
            onErro(err instanceof Error ? err.message : 'Não foi possível preparar a foto');
        } finally {
            setProcessando(false);
        }
    };

    const bloqueado = disabled || processando;

    return (
        <div className="d-flex flex-wrap gap-2">
            {/* accept="image/*": deixa o celular oferecer todas as fotos (inclusive HEIC, convertida em prepararImagem) */}
            <input ref={galeria} type="file" accept="image/*" className="d-none" onChange={escolher} />
            <input ref={camera} type="file" accept="image/*" capture="environment" className="d-none" onChange={escolher} />
            {celular && (
                <Button variant="outline-primary" size={size} disabled={bloqueado} onClick={() => camera.current?.click()}>
                    <FontAwesomeIcon icon={faCamera} className="me-2" />
                    Tirar foto
                </Button>
            )}
            <Button variant="outline-secondary" size={size} disabled={bloqueado} onClick={() => galeria.current?.click()}>
                {processando
                    ? <><Spinner animation="border" size="sm" className="me-2" />Preparando...</>
                    : <><FontAwesomeIcon icon={faImage} className="me-2" />{celular ? 'Galeria' : rotulo}</>}
            </Button>
        </div>
    );
};

export default SeletorFoto;
