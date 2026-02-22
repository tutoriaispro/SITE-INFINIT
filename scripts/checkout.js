const checkoutElement = document.querySelector("#checkout");

(function handleSelectPaymentMethod() {
    if (!checkoutElement) return;

    const buttons = checkoutElement.querySelectorAll("[data-payment-method]");

    buttons.forEach((element, index) => {
        const paymentMethod = element.getAttribute("data-payment-method");

        element.addEventListener("click", () => {
            if (element.getAttribute("data-selected") === "true") return;

            checkoutElement
                .querySelectorAll("[data-payment-method][data-selected='true']")
                .forEach((el) => el.setAttribute("data-selected", "false"));

            element.setAttribute("data-selected", "true");
            window.paymentMethod = paymentMethod;

            const docField = checkoutElement.querySelector("input[name='document']");
            console.log;
            if (docField) {
                IMask(docField, { mask: "000.000.000-00" });

                const requireDoc = element.getAttribute("data-require-document") === "true";
                if (requireDoc) docField.classList.remove("hidden");
                else docField.classList.add("hidden");
            }
        });

        if (index === 0) element.click();
    });
})();

(function initCheckoutRendering() {
    if (!checkoutElement) return;

    const productsList = checkoutElement.querySelector("#products-list");
    const emptyProductsHTML = checkoutElement.querySelector("#empty-products")?.outerHTML || "";
    const pricing = checkoutElement.querySelector("#pricing");

    const coupon = checkoutElement.querySelector("#coupon");
    const couponError = coupon?.querySelector("#coupon-error");
    const couponInput = coupon?.querySelector("input");
    const couponButton = coupon?.querySelector("button");

    let appliedDiscount = null;

    function computeTotals() {
        const subTotal = CartHelper.items.reduce(
            (acc, item) =>
                acc +
                (item.type === "DEFAULT" ? item.pricing.price * item.quantity : item.variant.price * item.quantity),
            0,
        );

        let discountValue = 0;
        if (appliedDiscount && subTotal > 0) {
            const applicableSubtotal = subTotal;
            if (appliedDiscount.type === "PERCENTAGE") {
                discountValue = applicableSubtotal * (Number(appliedDiscount.amount || 0) / 100);
            } else if (appliedDiscount.type === "FIXED") {
                discountValue = Math.min(Number(appliedDiscount.amount || 0), applicableSubtotal);
            }
        }

        const total = Math.max(0, subTotal - discountValue);
        return { subTotal, discountValue, total };
    }

    function updatePricingUI() {
        if (!pricing) return;

        const subtotalEl = pricing.querySelector(".subtotal-value");
        const discountEl = pricing.querySelector(".discount-value");
        const totalEl = pricing.querySelector(".total-value");
        const payButtonPrice = document.querySelector("#pay-button-price");

        const { discountValue, subTotal, total } = computeTotals();

        if (subtotalEl) subtotalEl.textContent = formatPrice(subTotal);
        if (discountEl) discountEl.textContent = formatPrice(discountValue);
        if (totalEl) totalEl.textContent = formatPrice(total);
        if (payButtonPrice) payButtonPrice.textContent = formatPrice(total);
    }

    function renderProducts() {
        if (!productsList) return;
        const products = CartHelper.items;
        if (!products.length) {
            productsList.innerHTML = emptyProductsHTML;
            updatePricingUI();
            return;
        }

        productsList.innerHTML = getCheckoutItemsRender(products);
        try {
            window.lucide?.createIcons?.();
        } catch {}
        updatePricingUI();
        setupCartListeners();
    }

    function setCouponButtonState(state) {
        if (!couponButton) return;
        couponButton.setAttribute("data-state", state);
    }

    function applyCoupon(code) {
        if (!code) {
            if (couponError) couponError.textContent = "Informe um cupom válido";
            return;
        }

        function showError(message) {
            if (couponError) couponError.textContent = message;
        }

        useAction({
            autoExecute: true,
            handle: async () => {
                if (couponError) showError("");
                return await Mginex.getCoupon(code);
            },
            onError: (err) => {
                if (err?.message !== "CouponNotFoundError") showError(err.message);
                else showError("Não foi possível aplicar este cupom");
            },
            onSuccess: (data) => {
                if (!data.allProducts) {
                    const hasAll = CartHelper.items.every(
                        (product) =>
                            data.categories.includes(product?.category.id) || data.products.includes(product.id),
                    );
                    if (!hasAll)
                        throw new Error("O cupom de desconto não é aplicável para um ou mais itens no seu carrinho.");
                }

                const { total } = computeTotals();
                if (data.minAmount !== null && total < data.minAmount) {
                    throw new Error(`A compra deve ser no mínimo ${formatPrice(data.minAmount)} para aplicar o cupom.`);
                }

                appliedDiscount = data.discount;
                renderProducts();
                setCouponButtonState("remove");
                updatePricingUI();

                window.couponCode = code;
            },
        });
    }

    function removeCoupon() {
        appliedDiscount = null;
        setCouponButtonState("apply");
        if (couponError) couponError.textContent = "";
        if (couponInput) couponInput.value = "";
        updatePricingUI();
    }

    couponButton?.addEventListener("click", async () => {
        if (appliedDiscount) {
            removeCoupon();
            return;
        }
        applyCoupon(couponInput?.value?.trim());
    });

    window.addEventListener("DOMContentLoaded", () => {
        renderProducts();
    });

    window.addEventListener("cart-items-updated", () => {
        renderProducts();
    });
})();

(function initCheckoutSubmit() {
    if (!checkoutElement) return;

    const payButton = checkoutElement.querySelector("#pay-button");
    if (!payButton) return;

    function setLoading(state) {
        try {
            if (state) {
                payButton.setAttribute("disabled", "true");
                payButton.setAttribute("aria-busy", "true");
                payButton.classList.add("opacity-80");

                if (!payButton.dataset.originalHtml) {
                    payButton.dataset.originalHtml = payButton.innerHTML;
                }

                payButton.innerHTML = `<div class="flex items-center justify-center gap-2">${Spinner({
                    size: 6,
                })}</div>`;
            } else {
                payButton.removeAttribute("disabled");
                payButton.removeAttribute("aria-busy");
                payButton.classList.remove("opacity-80");

                if (payButton.dataset.originalHtml) {
                    payButton.innerHTML = payButton.dataset.originalHtml;
                }
            }
        } catch {}
    }

    payButton.addEventListener("click", (e) => {
        e.preventDefault();

        const name = checkoutElement.querySelector("input[name=name]")?.value;
        const email = checkoutElement.querySelector("input[name=email]")?.value?.trim();
        const document = checkoutElement.querySelector("input[name=document]")?.value?.trim();

        const payer = {
            name: name?.split(" ")[0] || undefined,
            surname: name?.split(" ")[1] || undefined,
            email: email || undefined,
            document: document || undefined,
        };

        useAction({
            autoExecute: true,
            handle: async () => {
                if (CartHelper.cart.length < 1) throw new Error("MinimumOrderTotalError");

                setLoading(true);
                return await Mginex.placeOrder({
                    items: CartHelper.cart.map((item) => ({
                        productId: item.productId,
                        variantId: item.variantId,
                        quantity: item.quantity,
                        fields: item.fields,
                    })),
                    couponCode: window.couponCode || null,
                    paymentMethod: window.paymentMethod,
                    payer: payer,
                    utmParams: JSON.parse(decodeURIComponent(getCookie("mx_utm_params"))),
                });
            },
            onError: (err) => {
                setLoading(false);
                if (err.message === "GatewayNotFoundError") return toast.error("Escolha um método de pagamento");
                else if (err.message === "StockQuantityAvailableNotEnoughError")
                    return toast.error("Algum item do carrinho não possui mais estoque disponível para compra.");
                else if (err.message === "MinimumOrderTotalError")
                    return toast.error("O pedido deve ser no mínimo R$0,20 para ser gerado o pagamento.");
                else if (err.message.startsWith("MissingPayerField:") || err.message.includes("Invalid email")) {
                    const field = err.message.includes("Invalid email") ? "email" : err.message.split(":")[1];
                    return toast.error(
                        `O campo ${field === "name" ? "nome" : field === "surname" ? "sobrenome" : field} deve ser preenchido para continuar!`,
                    );
                } else toast.error(`Não foi possível prosseguir código: ${err.message}`);
            },
            onSuccess: (data) => {
                CartHelper.clear();
                setLoading(false);

                publishEvent("order_created", { orderId: data.orderId });
                toast.success("Pedido criado com sucesso, agora estamos aguardando o pagamento...");
                if (data.isApproved) window.location.href = `/order/${data.orderId}`;
                else {
                    if (window.paymentMethod === "PIX") window.location.href = `/payments/${data.orderId}`;
                    else {
                        window.open(data.payment.paymentLink, "_blank").focus();
                        setTimeout(() => {
                            window.location.href = `/order/${data.orderId}`;
                        }, 300);
                    }
                }
            },
        });
    });
})();
