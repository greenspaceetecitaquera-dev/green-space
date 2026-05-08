// ==========================================================
// 1. IMPORTAÇÕES E CONFIGURAÇÃO DO FIREBASE
// ==========================================================
import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { ref, set, onValue, remove, get, push } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-database.js";

//Importação do sistema de notificações
import { showToast } from "./toast.js";

// declaração do carrinho:
let carrinho = JSON.parse(localStorage.getItem('carrinho')) || [];

// ==========================================================
// 2. SISTEMA DE LOGIN (UNIFICADO) Úsuario normal e ADMIN
// ==========================================================

const btnLoginAuth = document.getElementById('btn-login-auth');
const userInfo = document.getElementById('user-info');
const userNameSpan = document.getElementById('user-name');
const btnLogout = document.getElementById('btn-logout');


if (btnLogout) {
    btnLogout.addEventListener('click', () => {
        signOut(auth).then(() => {
            // 1. Mostra a mensagem primeiro
            showToast("Você saiu da conta com sucesso! 🌿", "info");

            // 2. Aguarda 1.5 segundos (tempo suficiente para o usuário ler)
            // antes de recarregar a página
            setTimeout(() => {
                window.location.reload();
            }, 1500); 
        }).catch((error) => {
            showToast("Erro ao sair: " + error.message, "error");
        });
    });
}

onAuthStateChanged(auth, async (user) => {
    const dashboardLink = document.getElementById("dashboard-link");
    const pedidosLink = document.getElementById("pedidos-link");
    const adminLink = document.getElementById("admin-link");

    if (user) {
        // UI de login
        if (btnLoginAuth) btnLoginAuth.style.display = 'none';
        if (userInfo) userInfo.style.display = 'flex';
        if (userNameSpan) userNameSpan.innerHTML = `<a href="perfil.html" style="color: inherit; text-decoration: none;" title="Acessar Meu Perfil">Olá, ${user.displayName || user.email.split('@')[0]}</a>`;

        // Links do nav
        if (dashboardLink) dashboardLink.style.display = 'block';
        if (pedidosLink) pedidosLink.style.display = 'block';
        
        // Verifica se é admin no banco de dados para mostrar o link
        if (adminLink) {
            try {
                const userSnapshot = await get(ref(db, `usuarios/${user.uid}`));
                if (userSnapshot.exists() && userSnapshot.val().isAdmin === true) {
                    adminLink.style.display = 'block';
                } else {
                    adminLink.style.display = 'none';
                }
            } catch (error) {
                console.error("Erro ao verificar permissão de admin", error);
                adminLink.style.display = 'none';
            }
        }

        // Carrega carrinho do Firebase uma vez
        const carrinhoRef = ref(db, 'carrinhos/' + user.uid);
        get(carrinhoRef).then((snapshot) => {
            if (snapshot.exists()) {
                const dados = snapshot.val();
                carrinho = Array.isArray(dados) ? dados : Object.values(dados);
                renderizarCarrinho();
            }
        });

    } else {
        // UI de logout
        if (btnLoginAuth) btnLoginAuth.style.display = 'block';
        if (userInfo) userInfo.style.display = 'none';
        if (dashboardLink) dashboardLink.style.display = 'none';
        if (pedidosLink) pedidosLink.style.display = 'none';
        if (adminLink) adminLink.style.display = 'none';
    }
});
// ==========================================================
// 3. CARROSSEL E FILTROS
// ==========================================================
let slides = document.querySelectorAll('.slide');
let currentSlide = 0;
if (slides.length > 0) {
    setInterval(() => {
        slides[currentSlide].classList.remove('active');
        currentSlide = (currentSlide + 1) % slides.length;
        slides[currentSlide].classList.add('active');
    }, 5000);
}


// ==========================================================
// 4. CONTROLE DO CARRINHO (LÓGICA PRINCIPAL)
// ==========================================================
// movi para o começo da pagina porque a seção 2 ja tenta usar o carrinho
// e essa é a declaração dele:
// let carrinho = JSON.parse(localStorage.getItem('carrinho')) || [];

window.toggleCart = function() {
    const cart = document.getElementById('cart-sidebar');
    const overlay = document.getElementById('cart-overlay');
    if (cart && overlay) {
        cart.classList.toggle('open');
        if (cart.classList.contains('open')) {
            overlay.style.display = 'block';
            setTimeout(() => overlay.classList.add('open'), 10);
        } else {
            overlay.classList.remove('open');
            setTimeout(() => overlay.style.display = 'none', 400);
        }
    }
};

window.adicionarAoCarrinho = function(nome, preco, imagem) {
    const produto = {
        nome: nome,
        preco: preco, // Sem precisar de parseFloat ou replace
        imagem: imagem,
        id: crypto.randomUUID()
    };
    carrinho.push(produto);
    atualizarTudo();
    if (!document.getElementById('cart-sidebar').classList.contains('open')) window.toggleCart();
};

window.removerDoCarrinho = function(index) {
    carrinho.splice(index, 1);
    atualizarTudo();
};

window.limparCarrinho = function() {
    if (carrinho.length === 0) return;

    if (confirm("Deseja limpar todo o carrinho?")) {
        carrinho = [];

        const user = auth.currentUser;
        if (user) {
            remove(ref(db, 'carrinhos/' + user.uid)); //  limpa no Firebase
        }

        atualizarTudo();
    }
};

function atualizarTudo() {
    localStorage.setItem('carrinho', JSON.stringify(carrinho));
    renderizarCarrinho();

    const user = auth.currentUser;
    if (user) {
        salvarCarrinhoFirebase(user.uid); //  salva no Firebase
    }
}
function renderizarCarrinho() {
    const container = document.getElementById('cart-items');
    const totalEl = document.getElementById('total-price');
    if (!container || !totalEl) return;
    

   const cartCountEl = document.getElementById('cart-count');
    if (cartCountEl) {
        cartCountEl.innerText = carrinho.length;
        
        // Se o carrinho estiver vazio, mostra 0 ou esconde
        if (carrinho.length === 0) {
            cartCountEl.style.display = "none";
        } else {
            cartCountEl.style.display = "flex";
        }
    }

    container.innerHTML = carrinho.length === 0 ? '<p class="empty-msg">Seu carrinho está vazio.</p>' : '';
    let total = 0;

    carrinho.forEach((item, index) => {
        total += item.preco;
        container.innerHTML += `
            <div class="cart-item">
                <img src="${item.imagem}" style="width:50px; height:50px; object-fit:cover; border-radius:5px;">
                <div class="cart-item-info">
                    <h4>${item.nome}</h4>
                    <span>R$ ${item.preco.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span>
                </div>
                <button onclick="removerDoCarrinho(${index})" class="btn-remove">✕</button>
            </div>`;
    });
    totalEl.innerText = `R$ ${total.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`;
}

// CARRINHO FIREBASE
function salvarCarrinhoFirebase(userId) {
    set(ref(db, 'carrinhos/' + userId), carrinho);
}

// ==========================================================
// 5. INICIALIZAÇÃO DE EVENTOS
// ==========================================================
document.addEventListener('DOMContentLoaded', () => {
    renderizarCarrinho(); 

    const btnClose = document.querySelector('.close-cart');
    if (btnClose) btnClose.onclick = () => window.toggleCart();

    const btnClear = document.getElementById('btn-clear-cart');
    if (btnClear) btnClear.onclick = () => window.limparCarrinho();

    const btnFinalizar = document.querySelector('.btn-checkout');
    if (btnFinalizar) {
        btnFinalizar.onclick = () => {
            if (carrinho.length === 0) return showToast("Carrinho Vazio!", "error");
            //alert("Carrinho vazio!");
            window.location.href = 'checkout.html';
        };
    }
});



// ==========================================================
// 6. UTILITÁRIOS (SCROLL SPY)
// ==========================================================
window.addEventListener('scroll', () => {
    let current = "";
    document.querySelectorAll('section').forEach(s => {
        if (window.pageYOffset >= s.offsetTop - 200) current = s.id;
    });
    document.querySelectorAll('nav ul li a').forEach(l => {
        l.classList.remove("active");
        if (l.getAttribute("href") === `#${current}`) l.classList.add("active");
    });
});

// ==========================================================
// 7. BARRA DE PESQUISA
// ==========================================================

// script-busca.js

// ... (mantenha suas importações e config do Firebase aqui) ...

const containerBusca = document.getElementById('container-busca');
const secaoProdutos = document.getElementById('servicos'); // Certifique-se que sua <section> tem id="produtos"

// Função que verifica a posição do scroll
window.addEventListener('scroll', () => {
    if (!secaoProdutos) return;

    const posicaoProdutos = secaoProdutos.getBoundingClientRect().top;
    const alturaJanela = window.innerHeight;

    // Se o topo da seção de produtos chegar perto do meio da tela, mostra a busca
    if (posicaoProdutos < alturaJanela / 2) {
        containerBusca.classList.remove('hidden');
    } else {
        containerBusca.classList.add('hidden');
    }
});

// Lógica de busca (mantenha a que já fizemos)
const inputBusca = document.getElementById('input-busca');
if (inputBusca) {
    inputBusca.addEventListener('input', () => {
        const termo = inputBusca.value.toLowerCase();
        const cards = document.querySelectorAll('.product-card');
        
        cards.forEach(card => {
            const nome = card.querySelector('h3').innerText.toLowerCase();
            card.style.display = nome.includes(termo) ? 'flex' : 'none';
        });
    });
}

// ==========================================================
// 8. Renderizar produtos (VERSÃO SEGURA)
// ==========================================================
const productGrid = document.getElementById('product-grid');

function carregarProdutos() {
    if (!productGrid) return;
    
    // Usamos get() em vez de onValue para evitar que o Firebase 
    // fique "pendurado" tentando sincronizar se a conexão cair
    get(ref(db, 'produtos-da-loja')).then((snapshot) => {
        let htmlFinal = "";

        if (snapshot.exists()) {
            snapshot.forEach((childSnapshot) => {
                const produto = childSnapshot.val();
                htmlFinal += `
                    <div class="product-card" data-category="${produto.categoria}">
                        <div class="product-thumb">
                            <img src="${produto.imagem}" alt="${produto.nome}">
                        </div>
                        <div class="product-details">
                            <h3>${produto.nome}</h3>
                            <p>${produto.descricao}</p>
                            <div class="product-price-action">
                                <span class="price">R$ ${produto.preco.toFixed(2).replace('.', ',')}</span>
                                <button class="btn-buy-icon" onclick="adicionarAoCarrinho('${produto.nome}', ${produto.preco}, '${produto.imagem}')">
                                    🛒 Adicionar
                                </button>
                            </div>
                        </div>
                    </div>`;
            });
            productGrid.innerHTML = htmlFinal;
        } else {
            productGrid.innerHTML = "<p>Nenhum produto encontrado. 🌿</p>";
        }
    }).catch((error) => {
        //console.error("Erro ao carregar produtos:", error);
        showToast("Erro ao carregar produtos", + error, "error");
        productGrid.innerHTML = "<p>Erro ao carregar vitrine. Verifique sua conexão.</p>";
    });
}

// Chama a função de carregar assim que o script rodar
carregarProdutos();

// FUNÇÃO PARA O FILTRO CONTINUAR FUNCIONANDO
window.filterProducts = function(categoria) {
    const cards = document.querySelectorAll('.product-card');
    const buttons = document.querySelectorAll('.filter-btn');

    // Ajusta as classes ativas nos botões
    buttons.forEach(btn => {
        btn.classList.remove('active');
        if(btn.innerText.toLowerCase() === categoria.toLowerCase() || (categoria === 'todos' && btn.innerText === 'Todos')) {
            btn.classList.add('active');
        }
    });

    // Filtra os cards
    cards.forEach(card => {
        if (categoria === 'todos' || card.getAttribute('data-category') === categoria) {
            card.style.display = "block";
        } else {
            card.style.display = "none";
        }
    });
};

// ==========================================================
// 10. FORMULÁRIO DE CONTATO - SALVAR NO FIREBASE
// ==========================================================

const formContato = document.querySelector('.modern-form');

if (formContato) {
    formContato.addEventListener('submit', async (e) => {
        e.preventDefault();

        const btnEnviar = formContato.querySelector('button');
        btnEnviar.disabled = true;
        btnEnviar.innerText = "Enviando...";

        const novaMsg = {
            nome: formContato.querySelector('input[type="text"]').value,
            email: formContato.querySelector('input[type="email"]').value,
            assunto: formContato.querySelector('select').value,
            mensagem: formContato.querySelector('textarea').value,
            data: new Date().toLocaleDateString('pt-BR'),
            hora: new Date().toLocaleTimeString('pt-BR'),
            lida: false
        };

        try {
            await push(ref(db, 'mensagens-contato'), novaMsg);
            //alert("Mensagem enviada com sucesso! Em breve entraremos em contato. 🌿");
            showToast("Mensagem enviada com sucesso! Em breve entraremos em contato.", "success");
            formContato.reset();
        } catch (error) {
            //alert("Erro ao enviar mensagem: " + error.message);
            showToast("Erro ao enviar mensagem", + error.message, "error");
        } finally {
            btnEnviar.disabled = false;
            btnEnviar.innerText = "Enviar Mensagem 🌿";
        }
    });
}

// ==========================================================
// 11. DEPOIMENTOS - LOOP INFINITO
// ==========================================================
document.querySelectorAll('.testimonials-col').forEach(col => {
    const clone = col.innerHTML;
    col.innerHTML += clone; // duplica os cards para o loop ser contínuo
});

// ==========================================================
// 12. EQUIPE - CARDS ANIMADOS
// ==========================================================
(function() {
    const cards = document.querySelectorAll('.equipe-card');
    const dotsContainer = document.getElementById('equipe-dots');
    if (!cards.length || !dotsContainer) return;

    let atual = 0;
    let intervalo;

    // cria dots
    cards.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.className = 'equipe-dot' + (i === 0 ? ' ativo' : '');
        dot.addEventListener('click', () => { irPara(i); resetIntervalo(); });
        dotsContainer.appendChild(dot);
    });

    function irPara(index) {
        cards[atual].classList.remove('ativo');
        dotsContainer.children[atual].classList.remove('ativo');
        atual = index;
        cards[atual].classList.add('ativo');
        dotsContainer.children[atual].classList.add('ativo');
    }

    function proximo() {
        irPara((atual + 1) % cards.length);
    }

    function resetIntervalo() {
        clearInterval(intervalo);
        intervalo = setInterval(proximo, 6000);
    }

    cards[0].classList.add('ativo');
    intervalo = setInterval(proximo, 6000);
})();

// ==========================================================
// 13. MENU HAMBURGUER MOBILE
// ==========================================================
window.toggleMenu = function() {
    const nav = document.querySelector('nav ul');
    const btn = document.getElementById('menu-hamburguer');
    nav.classList.toggle('aberto');
    btn.classList.toggle('aberto');
}

// fecha o menu ao clicar em um link
document.querySelectorAll('nav ul li a').forEach(link => {
    link.addEventListener('click', () => {
        document.querySelector('nav ul').classList.remove('aberto');
        document.getElementById('menu-hamburguer').classList.remove('aberto');
    });
});