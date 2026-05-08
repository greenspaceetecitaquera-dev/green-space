import { auth, db } from "../firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { ref, get, push, remove, onValue, set } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-database.js";

// Importação sistema de notificações
import { showToast } from "../toast.js";

// Elementos da Interface
const formProduto = document.getElementById('form-add-produto');
const listaProdutos = document.getElementById("lista-produtos");
const btnLoginAuth = document.getElementById('btn-login-auth');
const userInfo = document.getElementById('user-info');
const userNameSpan = document.getElementById('user-name');
const btnLogout = document.getElementById('btn-logout');

// ==========================================================
// 1. GESTÃO DE ESTADO E PROTEÇÃO (AUTH)
// ==========================================================
onAuthStateChanged(auth, async (user) => {
    if (user) {
        // 1.1 Verificar se é Admin no Banco de Dados
        try {
            const snapshot = await get(ref(db, `usuarios/${user.uid}`));
            if (snapshot.exists() && snapshot.val().isAdmin === true) {
                // Usuário é Admin: Ajustar UI e carregar dados
                if (btnLoginAuth) btnLoginAuth.style.display = 'none';
                if (userInfo) userInfo.style.display = 'flex';
                if (userNameSpan) userNameSpan.innerHTML = `<a href="../perfil.html" style="color: inherit; text-decoration: none;" title="Acessar Meu Perfil">Olá, ${user.displayName || user.email.split('@')[0]}</a>`;
                
                carregarProdutos(); // Só carrega produtos se for admin confirmado
                carregarMensagens();
            } else {
                // Não é admin: Expulsar para o index
                //alert("Acesso negado. Apenas administradores.");
                showToast("Acesso negado. Apenas administradores", "error");
                window.location.href = "../index.html";
            }
        } catch (error) {
            console.error("Erro ao verificar permissões:", error);
        }
    } else {
        // Não está logado: Expulsar para login
        window.location.href = "cadastro.html";
    }
});

// Logout
if (btnLogout) {
    btnLogout.addEventListener('click', () => {
        signOut(auth).then(() => window.location.href = '../index.html');
    });
}

// ==========================================================
// 2. RENDERIZAÇÃO DE PRODUTOS
// ==========================================================
function carregarProdutos() {
    const produtosRef = ref(db, 'produtos-da-loja');

    onValue(produtosRef, (snapshot) => {
        if (!listaProdutos) return;
        listaProdutos.innerHTML = "";

        if (!snapshot.exists()) {
            listaProdutos.innerHTML = "<p style='text-align:center;'>Nenhum produto cadastrado. 🌿</p>";
            return;
        }

        snapshot.forEach((child) => {
            const produto = child.val();
            const id = child.key;
            const precoNumerico = Number(produto.preco) || 0;

            // Tratamento de string para evitar erro no onclick
            const descSegura = (produto.descricao || "").replace(/'/g, "\\'").replace(/\n/g, ' ');

            listaProdutos.innerHTML += `
                <div class="produto-card-admin">
                    <img src="${produto.imagem}" alt="${produto.nome}">
                    <div class="produto-card-body">
                        <h4>${produto.nome}</h4>
                        <p>${produto.descricao}</p>
                        <div class="produto-card-footer">
                            <span class="preco">R$ ${precoNumerico.toFixed(2).replace('.', ',')}</span>
                            <div style="display:flex; gap:8px;">
                                <button class="btn-editar-card" onclick="abrirEdicao('${id}', '${produto.nome}', ${precoNumerico}, '${descSegura}', '${produto.categoria}')">
                                    ✏️ Editar
                                </button>
                                <button class="btn-excluir-card" onclick="excluirProduto('${id}')">
                                    🗑️ Excluir
                                </button>
                            </div>
                        </div>
                    </div>
                </div>`;
        });
    });
}

// ==========================================================
// 3. CADASTRO DE PRODUTO
// ==========================================================
if (formProduto) {
    formProduto.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = formProduto.querySelector('button');
        const arquivo = document.getElementById('prod-imagem').files[0];

        if (!arquivo) return showToast("Selecione uma imagem !!", "error");
        //alert("Selecione uma imagem!");

        btn.disabled = true;
        btn.innerText = "Processando...";

        const leitor = new FileReader();
        leitor.readAsDataURL(arquivo);
        leitor.onload = async () => {
            const novoProduto = {
                nome: document.getElementById('prod-nome').value,
                preco: parseFloat(document.getElementById('prod-preco').value),
                categoria: document.getElementById('prod-categoria').value,
                descricao: document.getElementById('prod-descricao').value,
                imagem: leitor.result,
                data: new Date().toLocaleDateString('pt-BR')
            };

            try {
                await push(ref(db, 'produtos-da-loja'), novoProduto);
                // alert("Cadastrado! 🌿");
                showToast("Cadastrado !!!", "success");
                formProduto.reset();
            } catch (err) {
                alert("Erro: " + err.message);
                showToast("Erro: ", + err.message, "error");
            } finally {
                btn.disabled = false;
                btn.innerText = "Cadastrar Produto";
            }
        };
    });
}

// ==========================================================
// 4. FUNÇÕES GLOBAIS (WINDOW)
// ==========================================================
window.excluirProduto = function(id) {
    if (confirm("Excluir este produto?")) {
        remove(ref(db, `produtos-da-loja/${id}`));
    }
};

window.abrirEdicao = function(id, nome, preco, descricao, categoria) {
    document.getElementById('edit-id').value = id;
    document.getElementById('edit-nome').value = nome;
    document.getElementById('edit-preco').value = preco;
    document.getElementById('edit-descricao').value = descricao;
    document.getElementById('edit-categoria').value = categoria;
    
    document.getElementById('edit-panel').classList.add('aberto');
    document.getElementById('edit-overlay').classList.add('aberto');
};

window.fecharEdicao = function() {
    document.getElementById('edit-panel').classList.remove('aberto');
    document.getElementById('edit-overlay').classList.remove('aberto');
    document.body.style.overflow = '';
};

// ==========================================================
// 5. SALVAR ALTERAÇÕES DA EDIÇÃO
// ==========================================================
window.salvarEdicao = async function() {
    const btn = document.querySelector('.edit-btn-salvar');
    const id = document.getElementById('edit-id').value;
    
    // Pegar os novos valores dos campos
    const nome = document.getElementById('edit-nome').value;
    const preco = parseFloat(document.getElementById('edit-preco').value);
    const descricao = document.getElementById('edit-descricao').value;
    const categoria = document.getElementById('edit-categoria').value;
    const arquivo = document.getElementById('edit-imagem').files[0];

    if (!id) return showToast("Erro ID do produto não encontrado", "error");
    //alert("Erro: ID do produto não encontrado.");

    btn.disabled = true;
    btn.innerText = 'Salvando...';

    try {
        if (arquivo) {
            // Caso 1: O usuário selecionou uma NOVA imagem
            const leitor = new FileReader();
            leitor.readAsDataURL(arquivo);
            leitor.onload = async () => {
                await set(ref(db, `produtos-da-loja/${id}`), {
                    nome,
                    preco,
                    descricao,
                    categoria,
                    imagem: leitor.result, // Nova imagem em Base64
                    data: new Date().toLocaleDateString('pt-BR')
                });
                finalizarEdicao(btn);
            };
        } else {
            // Caso 2: O usuário NÃO trocou a imagem (mantém a atual)
            // Primeiro buscamos a imagem que já existe no banco
            const snapshot = await get(ref(db, `produtos-da-loja/${id}`));
            const imagemAtual = snapshot.val().imagem;

            await set(ref(db, `produtos-da-loja/${id}`), {
                nome,
                preco,
                descricao,
                categoria,
                imagem: imagemAtual, // Mantém a imagem antiga
                data: new Date().toLocaleDateString('pt-BR')
            });
            finalizarEdicao(btn);
        }
    } catch (error) {
        //console.error("Erro ao salvar:", error);
        //alert('Erro ao salvar: ' + error.message);
        showToast("Erro ao Salvar. ", + error.message, "error");
        btn.disabled = false;
        btn.innerText = 'Salvar Alterações 🌿';
    }
};

// Função auxiliar para fechar o painel e resetar o botão
function finalizarEdicao(btn) {
    // alert('Produto atualizado com sucesso! 🌿');
    showToast("Produto atualizado com sucesso!", "success");
    window.fecharEdicao(); // Chama a função global de fechar
    btn.disabled = false;
    btn.innerText = 'Salvar Alterações 🌿';
}

// ==========================================================
// 6. MENSAGENS DE CONTATO
// ==========================================================
let todasMensagens = {};
let filtroAtual = 'todas';

function carregarMensagens() {
    const msgRef = ref(db, 'mensagens-contato');

    onValue(msgRef, (snapshot) => {
        const lista = document.getElementById('lista-mensagens');
        if (!lista) return;

        if (!snapshot.exists()) {
            lista.innerHTML = '<p class="msg-vazia">Nenhuma mensagem ainda. 📭</p>';
            return;
        }

        todasMensagens = snapshot.val();
        renderizarMensagens();
    });
}

function renderizarMensagens() {
    const lista = document.getElementById('lista-mensagens');
    if (!lista) return;

    const ids = Object.keys(todasMensagens).reverse();
    let htmlFinal = '';
    let count = 0;

    ids.forEach(id => {
        const msg = todasMensagens[id];

        if (filtroAtual === 'nao-lidas' && msg.lida) return;
        if (filtroAtual === 'lidas' && !msg.lida) return;

        count++;
        htmlFinal += `
            <div class="msg-card ${msg.lida ? '' : 'nao-lida'}" id="msg-${id}">
                <div class="msg-header">
                    <div class="msg-header-esquerda">
                        <h4>${msg.nome}</h4>
                        <span>${msg.email}</span>
                    </div>
                    <span class="msg-assunto">${msg.assunto}</span>
                </div>
                <div class="msg-texto">${msg.mensagem}</div>
                <div class="msg-footer">
                    <span class="msg-data">📅 ${msg.data} às ${msg.hora}</span>
                    <div class="msg-acoes">
                        ${!msg.lida ? `<button class="btn-msg-lida" onclick="marcarLida('${id}')">✓ Marcar como lida</button>` : '<span style="font-size:0.8rem; color:#aaa;">✓ Lida</span>'}
                        <button class="btn-msg-excluir" onclick="excluirMensagem('${id}')">🗑️ Excluir</button>
                    </div>
                </div>
            </div>`;
    });

    lista.innerHTML = count === 0
        ? '<p class="msg-vazia">Nenhuma mensagem nesta categoria. 📭</p>'
        : htmlFinal;
}

window.filtrarMensagens = function(filtro) {
    filtroAtual = filtro;

    document.querySelectorAll('.msg-filtro-btn').forEach(btn => {
        btn.classList.remove('ativo');
    });
    event.target.classList.add('ativo');

    renderizarMensagens();
};

window.marcarLida = async function(id) {
    await set(ref(db, `mensagens-contato/${id}/lida`), true);
};

window.excluirMensagem = function(id) {
    if (confirm("Excluir esta mensagem?")) {
        remove(ref(db, `mensagens-contato/${id}`));
    }
};