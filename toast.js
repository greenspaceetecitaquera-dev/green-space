// toast.js - Sistema de notificações reutilizável
export function showToast(mensagem, tipo = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;

    const icone = tipo === 'success' ? '✅' : tipo === 'error' ? '❌' : 'ℹ️';

    toast.innerHTML = `
        <span>${icone} ${mensagem}</span>
        <span style="margin-left:15px; font-size:12px; opacity:0.7; flex-shrink:0;">✕</span>
    `;

    container.appendChild(toast);

    const autoRemove = setTimeout(() => {
        toast.classList.add('fade-out');
        toast.addEventListener('animationend', () => toast.remove());
    }, 4000);

    toast.onclick = () => {
        clearTimeout(autoRemove);
        toast.remove();
    };
}