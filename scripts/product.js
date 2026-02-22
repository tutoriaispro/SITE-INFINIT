const customFields = getScriptData("__mginex_products_fields", []);

(function initVariantsListenears() {
    const variantsElement = document.querySelector("#variation-list");
    if (!variantsElement) return;

    const variantsList = variantsElement.querySelectorAll("button");

    const pricing = document.querySelector("#product-price");
    const title = document.querySelector("#product-title");
    const inventory = document.querySelector("#product-inventory");

    const purchaseButton = document.querySelector("#purchase-button");
    const addToCartButton = document.querySelector("#add-to-cart-button");

    const variants = getScriptData("__mginex_products_variants", []);

    variantsList.forEach((element) => {
        element.addEventListener("click", () => {
            if (element.getAttribute("data-selected") === "true") return;

            const oldVariant = variantsElement.querySelector("button[data-selected='true']");
            if (oldVariant) oldVariant.setAttribute("data-selected", "false");

            element.setAttribute("data-selected", "true");

            const variantProps = variants.find((variant) => variant.id === element.getAttribute("data-variant-id"));
            if (variantProps) {
                if (pricing) pricing.textContent = formatPrice(variantProps.price);
                if (title) title.textContent = variantProps.title;
                if (inventory)
                    inventory.textContent = `${variantProps.inventory.stock === null ? "+100 em estoque" : `${variantProps.inventory.stock} em estoque`}`;
                if (purchaseButton) purchaseButton.disabled = !variantProps.inventory.hasStock;
                if (addToCartButton) addToCartButton.disabled = !variantProps.inventory.hasStock;
            }
        });
    });
})();

(function initCustomFieldsListenears() {
    const customFieldsElement = document.querySelector("#custom-fields-list");
    if (!customFieldsElement) return;

    const customFieldsList = customFieldsElement.querySelectorAll("div[data-custom-field-id]");

    const submitButton = document.querySelector("#submit-fields");
    if (!submitButton) return;

    submitButton.addEventListener("click", () => {
        let fields = {};

        for (const element of customFieldsList) {
            const isRequired = element.getAttribute("data-custom-field-required");
            const customFieldType = element.getAttribute("data-custom-field-type");
            const customFieldLabel = element.getAttribute("data-custom-field-label");
            const customFieldMin = parseInt(element.getAttribute("data-custom-field-min") ?? "0");
            const customFieldMax = parseInt(element.getAttribute("data-custom-field-max") ?? "0");
            let customFieldValue =
                (element.getAttribute("data-custom-field-value") ?? customFieldType !== "ROBLOX")
                    ? element.querySelector("input")?.value
                    : null;
            const customFieldId = element.getAttribute("data-custom-field-id");

            if (customFieldType === "NUMBER") customFieldValue = customFieldValue ? parseInt(customFieldValue) : null;

            if (isRequired === "true" && customFieldType === "ROBLOX" && !customFieldValue)
                return toast.error("Os campos de nome de usuário do roblox devem ser preenchidos para continuar.");
            if (isRequired === "true" && customFieldType !== "ROBLOX") {
                const inputElement = element.querySelector("input");
                if (!inputElement) return;

                if (!inputElement.value) return toast.error(`O campo ${customFieldLabel} é obrigatório.`);
            }
            if ((customFieldType !== "ROBLOX" && customFieldValue) || typeof customFieldValue === "number") {
                if (customFieldType === "NUMBER" && customFieldValue < customFieldMin)
                    return toast.error(`O campo ${customFieldLabel} não pode ser menor que ${customFieldMin}`);
                else if (customFieldType === "NUMBER" && customFieldValue > customFieldMax)
                    return toast.error(`O campo ${customFieldLabel} não pode ser maior que ${customFieldMax}`);
                else if (customFieldType === "TEXT" && customFieldValue.length < customFieldMin)
                    return toast.error(
                        `O campo ${customFieldLabel} deve conter no mínimo ${customFieldMin} caractéres.`,
                    );
                else if (customFieldType === "TEXT" && customFieldValue.length > customFieldMax)
                    return toast.error(
                        `O campo ${customFieldLabel} deve conter no máximo ${customFieldMax} caractéres.`,
                    );
            }

            if (customFieldValue) fields[customFieldId] = customFieldValue;
        }

        handleAddCartItem(fields, true);
    });

    customFieldsList.forEach((element) => {
        if (element.getAttribute("data-custom-field-type") !== "ROBLOX") return;

        const robloxError = element.querySelector("#roblox-error");
        const robloxUser = element.querySelector("#roblox-user");
        const robloxAvatar = element.querySelector("#roblox-avatar");
        const robloxUsername = element.querySelector("#roblox-username");
        const robloxDisplayName = element.querySelector("#roblox-displayName");

        const input = element.querySelector("input");
        if (!input) return;

        function handleProfile(content) {
            useAction({
                autoExecute: true,
                handle: async () => {
                    robloxError.textContent = "";
                    return await Mginex.getRobloxUser(content);
                },
                onError: () => {
                    if (robloxError) robloxError.textContent = "Não foi possível encontrar algum usuário";
                },
                onSuccess: (data) => {
                    if (robloxAvatar) {
                        robloxAvatar.setAttribute("src", data.avatarUrl);
                        robloxAvatar.setAttribute("alt", data.displayName);
                    }
                    if (robloxUsername) robloxUsername.textContent = `@${data.name}`;
                    if (robloxDisplayName) robloxDisplayName.textContent = data.displayName;
                    if (robloxUser) robloxUser.classList.remove("hidden");

                    element.setAttribute("data-custom-field-value", data.name);
                },
            });
        }

        useTyping(input, {
            onStop: handleProfile,
        });
    });
})();

function handleAddCartItem(fields, canOpenCheckout = false) {
    const productElement = document.querySelector("#product-wrapper");
    if (!productElement) return;

    const variantsElement = document.querySelector("#variation-list");

    const productId = productElement.getAttribute("data-product-id");
    if (!productId) return;

    addCartItem(
        productId,
        1,
        variantsElement?.querySelector("button[data-selected='true']")?.getAttribute("data-variant-id"),
        fields,
        !canOpenCheckout,
    );
    if (canOpenCheckout) window.location.href = "/checkout";
}

function handleAddProduct(canOpenCheckout = false) {
    if (customFields.length < 1) handleAddCartItem(undefined, canOpenCheckout);
    else openDialog("custom-fields");
}
