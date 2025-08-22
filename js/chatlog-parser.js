$(document).ready(function() {

    let applyBackground = false;
    let applyCensorship = false;

    const $textarea = $("#chatlogInput");
    const $output = $("#output");
    const $toggleBackgroundBtn = $("#toggleBackground");
    const $toggleCensorshipBtn = $("#toggleCensorship");
    const $censorCharButton = $("#censorCharButton");
    const $lineLengthInput = $("#lineLengthInput");
    const $characterNameInput = $("#characterNameInput");
    const $toggleColorPaletteBtn = $("#toggleColorPalette");
    let $colorPalette = $("#colorPalette");

    $toggleBackgroundBtn.click(toggleBackground);
    $toggleCensorshipBtn.click(toggleCensorship);
    $censorCharButton.click(copyCensorChar);
    $lineLengthInput.on("input", processOutput);
    $characterNameInput.on("input", applyFilter);
    $textarea.off("input").on("input", throttle(processOutput, 200));

    function toggleBackground() {
        applyBackground = !applyBackground;
        $output.toggleClass("background-active", applyBackground);

        $toggleBackgroundBtn
            .toggleClass("btn-dark", applyBackground)
            .toggleClass("btn-outline-dark", !applyBackground);

        processOutput();
    }

    function toggleCensorship() {
        applyCensorship = !applyCancensorship;
        $toggleCensorshipBtn
            .toggleClass("btn-dark", applyCensorship)
            .toggleClass("btn-outline-dark", !applyCensorship);
        processOutput();
    }

    function applyFilter() {
        processOutput();
    }

    // Make applyFilter globally accessible
    window.applyFilter = applyFilter;

    function debounce(func, wait) {
        let timeout;
        return function(...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }

    function throttle(func, limit) {
        let lastFunc, lastRan;
        return function() {
            const context = this;
            const args = arguments;
            if (!lastRan) {
                func.apply(context, args);
                lastRan = Date.now();
            } else {
                clearTimeout(lastFunc);
                lastFunc = setTimeout(function() {
                    if (Date.now() - lastRan >= limit) {
                        func.apply(context, args);
                        lastRan = Date.now();
                    }
                }, limit - (Date.now() - lastRan));
            }
        };
    }

    function escapeRegex(text) {
        return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function formatSaysLine(line, currentCharacterName) {
        if (!currentCharacterName) {
            return wrapSpan("white", line);
        }

        // Check if line starts with [!]
        const hasExclamation = line.startsWith("[!]");
        const lineWithoutExclamation = hasExclamation ? line.substring(3).trim() : line;

        // Extract the speaker's name (before 'says')
        const nameMatch = lineWithoutExclamation.match(/^([^:]+?)\s+diz/);
        const speakerName = nameMatch ? nameMatch[1].trim().toLowerCase() : '';

        // Check if the line contains (to CharacterName) format
        const toSectionPattern = /\(para [^)]+\)/i;
        const hasToSection = toSectionPattern.test(lineWithoutExclamation);
        
        // Determine the color for the main content
        let mainColor;
        if (hasToSection) {
            // Extract the target name from (to CharacterName)
            const toSectionMatch = lineWithoutExclamation.match(toSectionPattern);
            const targetName = toSectionMatch ? toSectionMatch[0].match(/\(para ([^)]+)\)/i)[1].toLowerCase() : '';
            
            // If the target is the current character, color as white (directed at you)
            if (targetName === currentCharacterName.toLowerCase()) {
                mainColor = "white";
            } else {
                // If speaker is the current character, color as white, otherwise lightgrey
                mainColor = (speakerName === currentCharacterName.toLowerCase()) ? "white" : "lightgrey";
            }
        } else {
            // No (to CharacterName) format, check if speaker is the current character
            if (speakerName === currentCharacterName.toLowerCase()) {
                mainColor = "white";
            } else {
                mainColor = "lightgrey";
            }
        }

        // If line has [!], format it specially
        if (hasExclamation) {
            // For [!] lines, we need to handle the coloring differently
            // to avoid the wrapSpan function breaking down the HTML
            const restOfLine = lineWithoutExclamation;
            // Return HTML that won't be processed by makeTextColorable
            return `<span class="toyou colorable">[!]</span> <span class="${mainColor} colorable">${restOfLine}</span>`;
        }

        return wrapSpan(mainColor, line);
    }

    function replaceDashes(text) {
        return text.replace(/(\.{2,3}-|-\.{2,3})/g, '—');
    }

    function replaceCurlyApostrophes(text) {
        // More comprehensive approach: replace any character in the curly apostrophe Unicode range
        let result = text;
        for (let i = 0; i < text.length; i++) {
            const charCode = text.charCodeAt(i);
            if (charCode >= 8216 && charCode <= 8219 && charCode !== 39) {
                result = result.replace(text[i], "'");
            }
        }
        
        // Also try the regex approach
        result = result.replace(/['''']/g, "'");
        
        return result;
    }

   function processOutput() {
    const chatText = $textarea.val();
    const originalLines = chatText.split("\n");
    const maxLineLength = parseInt(document.getElementById("lineLengthInput").value, 10);
    const fragment = document.createDocumentFragment();

    originalLines.forEach((rawLine) => {
        // Adicionado para lidar com linhas em branco
        if (rawLine.trim() === '') {
            const div = document.createElement("div");
            div.className = "generated";
            div.innerHTML = '&nbsp;'; // Adiciona um espaço não quebrável para criar a linha
            fragment.appendChild(div);

            const clearDiv = document.createElement("div");
            clearDiv.className = "clear";
            fragment.appendChild(clearDiv);
            return; // Pula para a próxima linha
        }
        
        // Step 1: Remove timestamps as the very first step for each raw line
        let line = removeTimestamps(rawLine);

        // Step 2: Apply other pre-processing (dashes, curly apostrophes)
        line = replaceDashes(line);
        line = replaceCurlyApostrophes(line);

        // Step 3: Filter out unnecessary system messages early
        if (line.includes("Use /anim stop para parar as animações e remover os itens de suas mãos.") ||
            line.includes("Qualquer abuso do editor resultará em punições severas.") ||
            line.includes("foi expulso por:") || line.includes("foi banido por:") ||
            line.includes("⚠️Você pode agora pressionar K para se descongelar. Não segure W enquanto faz isso.") ||
            line.includes("[INFO] Se não funcionar, use .stop ou /anim stop.") ||
            line.includes("[INFO] Quando o veículo for respawnado do mapa, você poderá usar /vlista  para recuperá-lo novamente.") ||
            line.includes("((ANY MISUSAGE OF /FIXVEH IS BANNABLE, YOU MAY ONLY USE IT AFTER A BUG THAT LEFT YOU WITHOUT VEHICLES OOCLY.))") ||
            line.includes("[INFO] Você também pode usar /hat custom1-5 para escolher seus chapéus favoritos salvos!") ||
            line.includes("[ERROR] Esta animação não foi encontrada.") ||
            line.includes("[ERROR] This phone is locked.") ||
            line.includes("Use F2 to re-enable the chat and use F3 to activate the cursor. You can also use /pc for the cursor.")) {
            return; // Skip this line
        }

        // Step 4: Apply main formatting and coloring logic
        let formattedLineContent = formatLineWithFilter(line);

        // Step 5: Apply censorship
        formattedLineContent = applyUserCensorship(formattedLineContent);

        // Step 6: Break the formatted line into segments based on maxLineLength
        const segmentedLines = breakFormattedLine(formattedLineContent, maxLineLength);

        segmentedLines.forEach(segLine => {
            const div = document.createElement("div");
            div.className = "generated";
            div.innerHTML = segLine;
            
            // Add no-colorable class if it contains complex HTML that shouldn't be re-broken
            if (segLine.includes('<span') || segLine.includes('<div') || segLine.includes('<br')) {
                div.classList.add('no-colorable');
            }

            fragment.appendChild(div);

            const clearDiv = document.createElement("div");
            clearDiv.className = "clear";
            fragment.appendChild(clearDiv);
        });
    });

    $output.html('');
    $output.append(fragment);
    cleanUp();

    makeTextColorable();
}

    // Make processOutput globally accessible
    window.processOutput = processOutput;

    // Função auxiliar para quebrar linhas que já contêm HTML
    function breakFormattedLine(htmlString, maxLength) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlString;
        const resultLines = [];
        let currentLineHtml = '';
        let currentLineTextLength = 0; // Track actual text length, ignoring HTML tags

        function processNode(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                const text = node.textContent;
                for (let i = 0; i < text.length; i++) {
                    const char = text[i];
                    if (currentLineTextLength >= maxLength) {
                        resultLines.push(currentLineHtml.trim());
                        currentLineHtml = '';
                        currentLineTextLength = 0;
                    }
                    currentLineHtml += char;
                    currentLineTextLength++;
                }
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                const outerHtml = node.outerHTML;
                const innerText = node.textContent; // Use textContent for length calculation

                if (currentLineTextLength + innerText.length > maxLength && currentLineTextLength > 0) {
                    // Try to break before this element if it pushes over the limit
                    resultLines.push(currentLineHtml.trim());
                    currentLineHtml = '';
                    currentLineTextLength = 0;
                }

                currentLineHtml += outerHtml;
                currentLineTextLength += innerText.length; // Add length of text inside the tag
            }
        }

        // Use a recursive function to traverse nodes and break lines intelligently
        function traverseAndBreak(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                processNode(node);
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                // If it's a <br> tag, it signifies a forced line break
                if (node.tagName.toLowerCase() === 'br') {
                    if (currentLineHtml.trim().length > 0) {
                        resultLines.push(currentLineHtml.trim());
                    }
                    currentLineHtml = '';
                    currentLineTextLength = 0;
                    return; 
                }

                // Create a temporary element to hold the current node's content
                // This allows us to process its children and then wrap them if needed
                const tempElement = document.createElement(node.tagName);
                // Copy attributes to preserve classes like 'me', 'ame', 'colorable'
                for (let i = 0; i < node.attributes.length; i++) {
                    tempElement.setAttribute(node.attributes[i].name, node.attributes[i].value);
                }

                let tempElementContentLength = 0;
                const childNodes = Array.from(node.childNodes); // Clone childNodes as they might be modified
                childNodes.forEach(child => {
                    if (child.nodeType === Node.TEXT_NODE) {
                        tempElement.appendChild(child.cloneNode(true)); // Clone to avoid moving original
                        tempElementContentLength += child.textContent.length;
                    } else if (child.nodeType === Node.ELEMENT_NODE) {
                        // For nested elements, recursively process them and then append their HTML
                        // This might require a more complex length tracking if nested elements contain significant text
                        // For simplicity, we'll just append their outerHTML for now.
                        tempElement.appendChild(child.cloneNode(true));
                        tempElementContentLength += child.textContent.length;
                    }
                });

                // Now, decide if we can fit this entire element into the current line
                if (currentLineTextLength + tempElementContentLength > maxLength && currentLineTextLength > 0) {
                    resultLines.push(currentLineHtml.trim());
                    currentLineHtml = '';
                    currentLineTextLength = 0;
                }
                currentLineHtml += tempElement.outerHTML;
                currentLineTextLength += tempElementContentLength;
            }
        }

        Array.from(tempDiv.childNodes).forEach(node => traverseAndBreak(node));

        if (currentLineHtml.trim().length > 0) {
            resultLines.push(currentLineHtml.trim());
        }
        return resultLines;
    }

    // Make processOutput globally accessible
    window.processOutput = processOutput;

    // Função auxiliar para escapar caracteres HTML
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}

function makeTextColorable() {
    $output.find('.generated:not(.no-colorable)').each(function() {
        const generatedDiv = $(this);
        const newNodes = [];

        // Itera sobre todos os nós filhos (texto e elementos)
        generatedDiv.contents().each(function() {
            if (this.nodeType === 3) { // Se for um nó de texto
                const text = this.textContent;
                // Divide o texto por espaços, mantendo os espaços no resultado
                const parts = text.split(/(\s+)/); 
                const wrappedParts = parts.map(part => {
                    if (part.trim() !== '') {
                        // Se for uma palavra, envolve em um span colorable
                        return `<span class="colorable">${escapeHtml(part)}</span>`;
                    } else {
                        // Se for um espaço, mantém como está
                        return part;
                    }
                }).join('');
                newNodes.push(wrappedParts);
            } else if (this.nodeType === 1) { // Se for um elemento (ex: <span> já existente)
                // Adiciona a classe colorable ao elemento inteiro
                $(this).addClass('colorable');
                newNodes.push(this.outerHTML);
            }
        });

        generatedDiv.html(newNodes.join(''));
    });

    // Adiciona a classe no-colorable para evitar reprocessamento
    $output.find('.generated:not(.no-colorable)').addClass('no-colorable');
}

    function applyUserCensorship(line) {
        // Use a mais robusta abordagem para lidar com problemas de compatibilidade do navegador
        // Substitua ÷ com um delimitador mais confiável e lide com casos extremos
        try {
            return line.replace(/÷(.*?)÷/g, (match, p1) => {
                // Certifique-se de que não estamos duplicando conteúdo
                if (p1 && p1.trim()) {
                    return `<span class="hidden censored-content" data-original="${p1.replace(/"/g, '&quot;')}">${p1}</span>`;
                }
                return match; // Retorne o original se não houver conteúdo para censurar
            });
        } catch (error) {
            // Fallback para navegadores com problemas de regex
            console.warn('Falha na regex de censura, usando método alternativo:', error);
            return line.replace(/÷/g, '÷'); // Apenas retorne a linha como está se a regex falhar
        }
    }

    function removeTimestamps(line) {
        return line.replace(/\[\d{2}:\d{2}:\d{2}\] /g, "").trim();
    }

    function formatLineWithFilter(line) {
        // Remova os marcadores de censura para a lógica de formatação
        const cleanLine = line.replace(/÷(.*?)÷/g, '$1');
        const lowerLine = cleanLine.toLowerCase();

        const formattedLine = applySpecialFormatting(line, lowerLine);
        if (formattedLine) {
            return formattedLine;
        }

        const currentCharacterName = $("#characterNameInput").val().toLowerCase().trim();
        if (currentCharacterName && currentCharacterName !== "") {
            // Remova [!] se presente para detecção de nome
            const lineWithoutExclamation = cleanLine.replace(/^\[!\]\s*/, '');
            
            // Extraia o nome antes de "diz" e verifique se corresponde ao nome do personagem
            const nameMatch = lineWithoutExclamation.match(/^([^:]+?)\s+diz/);
            const speakerName = nameMatch ? nameMatch[1].trim().toLowerCase() : '';
            
            // Verifique se a linha contém o formato (para NomeDoPersonagem)
            const toSectionPattern = /\(para [^)]+\)/i;
            const hasToSection = toSectionPattern.test(lineWithoutExclamation);
            
            // Determine a cor para o conteúdo principal
            let mainColor;
            if (hasToSection) {
                // Extraia o nome do alvo da seção (para NomeDoPersonagem)
                const toSectionMatch = lineWithoutExclamation.match(toSectionPattern);
                const targetName = toSectionMatch ? toSectionMatch[0].match(/\(para ([^)]+)\)/i)[1].toLowerCase() : '';
                
                // Se o alvo for o personagem atual, colore como branco (direcionado a você)
                if (targetName === currentCharacterName) {
                    mainColor = "white";
                } else {
                    // Se o locutor for o personagem atual, colore como branco, caso contrário, cinza claro
                    mainColor = (speakerName === currentCharacterName) ? "white" : "lightgrey";
                }
            } else {
                // Sem o formato (para NomeDoPersonagem), verifique se o locutor é o personagem atual
                if (speakerName === currentCharacterName) {
                    mainColor = "white";
                } else {
                    mainColor = "lightgrey";
                }
            }
            
            return wrapSpan(mainColor, line);
        }

        return formatLine(line);
    }

    function applySpecialFormatting(line, lowerLine) {
        const currentCharacterName = $("#characterNameInput").val().toLowerCase().trim();

        // Verifique o padrão de clima primeiro
        const weatherFormatted = formatWeatherLine(line);
        if (weatherFormatted) {
            return weatherFormatted;
        }

        if (line.startsWith("[ALERT] Lockdown activated!")) {
            return wrapSpan("blue", line);
        }

        if (line.startsWith("You seized")) {
            const match = line.match(/^(You seized )(.+?)( from )(.+)$/);
            if (match) {
                const [_, prefix, item, from, name] = match;
                return wrapSpan("green", line);
            }
        }

        if (/^\*\* \[PRISON PA\].*\*\*$/.test(line)) {
            return wrapSpan("blue", line);
        }

        if (/(?:^\[\d{2}:\d{2}:\d{2}\] )?CHAT LOG: > .+/.test(line)) {

            let cleanMessage = line.replace(/^\[\d{2}:\d{2}:\d{2}\] /, "");

            cleanMessage = cleanMessage.replace(/^CHAT LOG: /, "");
            return wrapSpan("ame", cleanMessage);
        }

        if (line.includes("'s attempt has")) {
            if (line.includes("succeeded")) {
                const parts = line.match(/^(\* .+?'s attempt has )(succeeded\. )(\(\()(\d+%)(\)\))$/);
                if (parts) {
                    const [_, prefix, successWithDot, openParen, percent, closeParen] = parts;
                    return wrapSpan("me", prefix) + 
                           wrapSpan("green", successWithDot) + 
                           wrapSpan("white", openParen + percent + closeParen);
                }
            }
            if (line.includes("failed")) {
                const parts = line.match(/^(\* .+?'s attempt has )(failed\. )(\(\()(\d+%)(\)\))$/);
                if (parts) {
                    const [_, prefix, failWithDot, openParen, percent, closeParen] = parts;
                    return wrapSpan("me", prefix) + 
                           wrapSpan("death", failWithDot) + 
                           wrapSpan("white", openParen + percent + closeParen);
                }
            }
        }

        if (line.startsWith("[INFO]:") && line.includes("[") && line.includes("/")) {
            const match = line.match(/^(\[INFO\]:)\s*(\[\d{2}\/[A-Z]{3}\/\d{4}\])\s*(.+)$/);
            if (match) {
                const [_, info, date, message] = match;
                return wrapSpan("blue", info) + " " + wrapSpan("orange", date) + " " + wrapSpan("white", message);
            }
        }

        if (line.startsWith("You collected") || line.startsWith("You added")) {
            const match = line.match(/^(You (?:collected|added) )(\$\d+(?:,\d{3})*)((?:\s+from|\s+in) the property\.)$/);
            if (match) {
                const [_, prefix, amount, suffix] = match;
                return wrapSpan("white", prefix) + wrapSpan("green", amount) + wrapSpan("white", suffix);
            }
        }

        if (line.startsWith("[INTERVIEW]")) {
            return wrapSpan("green", line);
        }

        if (line.startsWith("Você retirou")) {
            const match = line.match(/^Você retirou \$\d+(?:,\d{3})*\.?$/);
            if (match) {
                return wrapSpan("green", line.endsWith(".") ? line : line + ".");
            }
        }

        if (line.startsWith("Você depositou")) {
            const match = line.match(/^Você depositou \$\d+(?:,\d{3})*\.?$/);
            if (match) {
                return wrapSpan("green", line.endsWith(".") ? line : line + ".");
            }
        }

        if (isRadioLine(line)) {
            if (!currentCharacterName) {
                return wrapSpan("radioColor", line);
            }
            return lowerLine.includes(currentCharacterName.toLowerCase())
                ? wrapSpan("radioColor", line)
                : wrapSpan("radioColor2", line);
        }

        if (lowerLine.includes("diz [lower]")) {
            return wrapSpan("darkgrey", line);
        }

        if (lowerLine.includes("diz [baixo]:")) {
            if (!currentCharacterName) {
                return wrapSpan("grey", line);
            }
            return lowerLine.includes(currentCharacterName.toLowerCase())
                ? wrapSpan("lightgrey", line)
                : wrapSpan("grey", line);
        }

        if (lowerLine.includes("diz [baixo] (para")) {
            if (!currentCharacterName) {
                return wrapSpan("grey", line);
            }

            const saysIndex = lowerLine.indexOf("diz");
            const nameBeforeSays = lowerLine.substring(0, saysIndex);
            if (nameBeforeSays.includes(currentCharacterName.toLowerCase())) {
                return wrapSpan("lightgrey", line);
            }
            return wrapSpan("grey", line);
        }

        if (line.includes("diz [baixo] (phone):") || line.includes("diz (celular):")) {
            if (currentCharacterName && line.toLowerCase().includes(currentCharacterName.toLowerCase())) {
                return wrapSpan("white", line);
            } else {
                return wrapSpan("yellow", line);
            }
        }

        if (line === "Injuries:") {
            return wrapSpan("blue", line);
        }

        if (lowerLine.includes("diz:") && !lowerLine.includes("[baixo]") && !lowerLine.includes("[lower]") && !lowerLine.includes("sussurros") && !lowerLine.includes("(phone)") && !lowerLine.includes("(viva-voz)")) {
            return formatSaysLine(line, currentCharacterName);
        }

        // Check for shouts before other conditions
        if (lowerLine.includes("grita:") || lowerLine.includes("grita (para")) {
            return wrapSpan("white", line);
        }

        // Handle panic alarm messages
        const panicAlarmPattern = /^\[(LSSD|LSPD|PHMC|SADCR) PANIC ALARM\] (.+) activated their panic alarm at (.+)$/i;
        const panicMatch = line.match(panicAlarmPattern);
        if (panicMatch) {
            const [_, department, officer, location] = panicMatch;
            return wrapSpan("blue", `[${department} PANIC ALARM]`) + 
                   wrapSpan("white", ` ${officer} activated their panic alarm at`) + 
                   wrapSpan("blue", ` ${location}`);
        }

        if (line.startsWith("you were frisked by")) {
            return wrapSpan("green", line);
        }

        if (lowerLine.startsWith("you've used")) {
            return wrapSpan("green", line);
        }

        if (line.match(/^___Description of .+___$/)) {
            return wrapSpan("blue", line);
        }

        if (line.startsWith("Age range:")) {
            const parts = line.split("Age range:");
            return wrapSpan("blue", "Age range:") + wrapSpan("white", parts[1]);
        }

        if (line.startsWith("->")) {
            const parts = line.split("->");
            return wrapSpan("blue", "->") + wrapSpan("white", parts[1]);
        }

        if (line.startsWith("[INFO]")) {
            const parts = line.split("[INFO]");
            return wrapSpan("blue", "[INFO]") + wrapSpan("white", parts[1]);
        }

        if (line.match(/^___Tattoos description of .+___$/)) {
            return wrapSpan("blue", line);
        }

        if (line.startsWith("[CASHTAP]")) {
            const parts = line.split("[CASHTAP]");
            return wrapSpan("green", "[CASHTAP]") + wrapSpan("white", parts[1]);
        }

        if (line.match(/\|------ .+'s Items \d{2}\/[A-Z]{3}\/\d{4} - \d{2}:\d{2}:\d{2} ------\|/)) {
            return wrapSpan("green", line);
        }

        if (line.match(/^(?:\[\d{2}:\d{2}:\d{2}\]\s+)?\d+: .+/)) {
            // Handle PH: lines directly without recursion
            if (line.includes("PH:")) {
                const phoneMatch = line.trim().match(/^(\d+: .+? x\d+ \(.+?\) -) (PH: \d+)$/);
                if (phoneMatch) {
                    const [_, itemPart, phonePart] = phoneMatch;
                    return wrapSpan("yellow", itemPart) + " " + wrapSpan("green", phonePart);
                }
            }

            if (line.includes("Dinheiro ($")) {
                const moneyMatch = line.match(/^(\d+: Dinheiro \()(\$\d+(?:,\d{3})*)(\) \(\d+g\))$/);
                if (moneyMatch) {
                    const [_, prefix, amount, suffix] = moneyMatch;
                    return wrapSpan("yellow", prefix) + wrapSpan("green", amount) + wrapSpan("yellow", suffix);
                }
            }
            return wrapSpan("yellow", line);
        }

        if (lowerLine.startsWith("peso total:")) {
            return wrapSpan("yellow", line);
        }

        if (lowerLine.startsWith("dinheiro em mãos:")) {
            return wrapSpan("green", line);
        }

        if (lowerLine.includes("left in jail")) {
            return formatJailTime(line);
        }

        const corpseDamagePattern = /^(.+?) \((ID)\) damages:/;
        const corpseDamageMatch = line.match(corpseDamagePattern);
        if (corpseDamageMatch) {
            const namePart = corpseDamageMatch[1];
            const restOfLine = line.slice(namePart.length);
            return `<span class="blue">${namePart}</span><span class="white">${restOfLine}</span>`;
        }

        const youBeenShotPattern = /You've been shot in the (.+?) with a (.+?) for (\d+) damage\. \(\(Health : (\d+)\)\)/;
        const youBeenShotMatch = line.match(youBeenShotPattern);
        if (youBeenShotMatch) {
            const [_, text, text2, numbers, numbers2] = youBeenShotMatch;
            return `<span class="death">You've been shot</span> <span class="white"> in the </span> <span class="death">${text}</span> <span class="white"> with a </span> <span class="death">${text2}</span> <span class="white"> for </span> <span class="death">${numbers}</span> <span class="white"> damage. ((Health : </span> <span class="death">${numbers2}</span> <span class="white">))</span>`;
        }

        if (line === "********** CHAMADA DE EMERGÊNCIA **********") {
            return '<span class="blue">' + line + '</span>';
        }

        if (line.includes("[POLICE MDC]")) {
            return formatPoliceMDC(line);
        }

        if (/\([^\)]+\) Message from [^:]+: .+/.test(line)) {
            return formatSmsMessage(line);
        }

        if (lowerLine.includes("you've set your main phone to")) return formatPhoneSet(line);

        if (/\([^\)]+\) Incoming call from .+/.test(line)) {
            return formatIncomingCall(line);
        }

        if (lowerLine === 'sua chamada foi atendida.') {
            return wrapSpan('yellow', line);
        }

        if (lowerLine === 'you have hung up the call.') {
            return wrapSpan('white', line);
        }

        if (lowerLine === 'the other party has declined the call.') {
            return wrapSpan('white', line);
        }

        if (lowerLine.startsWith("[info]")) return colorInfoLine(line);

        if (lowerLine.includes("[ch: vts - vessel traffic service]")) return formatVesselTraffic(line);

        if (/\[[^\]]+ -> [^\]]+\]/.test(line)) return wrapSpan("depColor", line);

        if (line.startsWith("*")) return wrapSpan("me", line);

        if (line.startsWith(">")) return wrapSpan("ame", line);

        if (lowerLine.includes("(phone) *")) return wrapSpan("me", line);

        if (lowerLine.includes("sussurra") || line.startsWith("(Carro)")) {
            return handleWhispers(line);
        }        

        if (lowerLine.includes("diz (phone):") || lowerLine.includes("diz (viva-voz):")) {
            return handleCellphone(line);
        }

        if (/\[[^\]]+ -> [^\]]+\]/.test(line)) return wrapSpan("depColor", line);

        if (lowerLine.includes("[Megafone]:")) return wrapSpan("yellow", line);

        if (line.includes("[Microfone]:")) {
            return wrapSpan("yellow", line);
        }

        if (line.includes("[STREET]")) {
            if (line.includes(" / ")) {

                const parts = line.match(/\[STREET\] Street name: (.+?) \/ (.+?) \| Zone: ([^.]+)(\.)/);
                if (parts) {
                    const [_, street1, street2, zone, dot] = parts;
                    return `${wrapSpan("blue", "[STREET]")} Street name: ${wrapSpan("orange", street1)} / ${wrapSpan("orange", street2)} | Zone: ${wrapSpan("orange", zone)}${dot}`;
                }
            } else {

                const parts = line.match(/\[STREET\] Street name: (.+?) \| Zone: ([^.]+)(\.)/);
                if (parts) {
                    const [_, street, zone, dot] = parts;
                    return `${wrapSpan("blue", "[STREET]")} Street name: ${wrapSpan("orange", street)} | Zone: ${wrapSpan("orange", zone)}${dot}`;
                }
            }
        }

        if (lowerLine.startsWith("info:")) {
            if (line.includes("card reader") || line.includes("card payment") || line.includes("swiped your card")) {
                return formatCardReader(line);
            }
            return formatInfo(line);
        }

        if (lowerLine.includes("you have received $")) return colorMoneyLine(line);

        if (lowerLine.includes("[drug lab]")) return formatDrugLab();

        if (lowerLine.includes("[character kill]")) return formatCharacterKill(line);

        if (/\[.*? intercom\]/i.test(lowerLine)) return formatIntercom(line);

        if (lowerLine.startsWith("you placed")) return wrapSpan("orange", line);

        if (/^you took.*from the property\.$/i.test(line))
            return wrapSpan("death", line);

        if (lowerLine.startsWith("you took")) return wrapSpan("orange", line);

        if (lowerLine.includes("from the property")) return wrapSpan("death", line);

        if (lowerLine.startsWith("you dropped")) return wrapSpan("death", line);

        if (lowerLine.startsWith("use /phonecursor")) return formatPhoneCursor(line);

        if (lowerLine.includes("has shown you their")) return formatShown(line);

        if (lowerLine.includes("you have successfully sent your current location")) 
            return wrapSpan("green", line);

        if (lowerLine.includes("you received a location from"))
            return colorLocationLine(line);

        if (lowerLine.includes("você deu") ||
            lowerLine.includes("pagou você") ||
            lowerLine.includes("você pagou") ||
            lowerLine.includes("você recebeu"))
            return handleTransaction(line);

        if (lowerLine.includes("agora você está mascarado")) return wrapSpan("green", line);

        if (lowerLine.includes("você mostrou o seu inventário para")) return wrapSpan("green", line);

        if (lowerLine.includes("você não está mais mascarado.")) return wrapSpan("death", line);

        if (lowerLine.includes("você está sendo roubado, use /arob")) return formatRobbery(line);

        // Convite para facção
        if (line.includes("Você recebeu um convite para se juntar à facção")) {
            const parts = line.split("juntar à facção ");
            const factionPart = parts[1].split(",")[0];
            return parts[0] + "juntar à facção " + wrapSpan("yellow", factionPart) + ", escreva /faccept para confirmar";
        }

        // Confirmação de entrada na facção
        if (line.includes("Agora você é membro de")) {
            const parts = line.split("membro de ");
            const factionPart = parts[1].split(" talvez")[0];
            return parts[0] + "membro de " + wrapSpan("yellow", factionPart) + " talvez seja necessário usar /switchfactions para defini-la como sua facção ativa!";
        }


        if (lowerLine.startsWith("you've cut")) return formatDrugCut(line);

        if (lowerLine.includes("[property robbery]")) return formatPropertyRobbery(line);

        if (/Você acabou de pegar .+?! Você sentirá os efeitos da droga em breve\./.test(line)) {
            return formatDrugEffect(line);
        }


        if (line.includes("[CASHTAP]")) {
            return formatCashTap(line);
        }

        if (lowerLine.includes("(goods)") || line.match(/(.+?)\s+x(\d+)\s+\((\d+g)\)/)) 
            return handleGoods(line);

        if (lowerLine.includes("diz:") && !lowerLine.includes("[baixo]") && !lowerLine.includes("[lower]") && !lowerLine.includes("sussurra") && !lowerLine.includes("(phone)") && !lowerLine.includes("(loudspeaker)")) {
            return formatSaysLine(line, currentCharacterName);
        }

        if (/^\*\* \[PRISON PA\].*\*\*$/.test(line)) {
            return formatPrisonPA(line);
        }

        const emergencyCallPattern = /^(Número do Log|Número de Telefone|Localização|Situação):\s*(.*)$/;
        const emergencyMatch = line.match(emergencyCallPattern);
        if (emergencyMatch) {
            const key = emergencyMatch[1];
            const value = emergencyMatch[2];
            return '<span class="blue">' + key + ': </span><span class="white">' + value + '</span>';
        }

        if (line.startsWith("You have bought a total of")) {
            const match = line.match(/^(You have bought a total of )(\d+)( items for )(\$\d+(?:,\d{3})*)( total\.)$/);
            if (match) {
                const [_, prefix, number, middle, amount, suffix] = match;
                return wrapSpan("white", prefix) + 
                       wrapSpan("white", number) + 
                       wrapSpan("white", middle) + 
                       wrapSpan("green", amount) + 
                       wrapSpan("white", suffix);
            }
        }

        if (line.startsWith("You have bought")) {
            const match = line.match(/^(You have bought )(X\d+)( PAYG Credit for )(\$\d+(?:,\d{3})*)(\.)$/i);
            if (match) {
                const [_, prefix, credit, middle, amount, suffix] = match;
                return wrapSpan("white", prefix) + 
                       wrapSpan("blue", credit + " PAYG Credit") + 
                       wrapSpan("white", " for ") + 
                       wrapSpan("green", amount) + 
                       wrapSpan("white", suffix);
            }
        }

        return null;
    }

    function formatLine(line) {
        const lowerLine = line.toLowerCase();

        if (line.includes("Equipped Weapons")) {
            return wrapSpan("green", line);
        }



        if (lowerLine.includes("was seized by")) {
            return wrapSpan("death", line);
        }

        if (line.match(/\|------ .+'s Items \d{2}\/[A-Z]{3}\/\d{4} - \d{2}:\d{2}:\d{2} ------\|/)) {
            return wrapSpan("green", line);
        }



        if (line.match(/^(?:\[\d{2}:\d{2}:\d{2}\]\s+)?\d+: .+/)) {
            if (line.includes("PH:")) {
                const phoneMatch = line.trim().match(/^(\d+: .+? x\d+ \(.+?\) -) (PH: \d+)$/);
                if (phoneMatch) {
                    const [_, itemPart, phonePart] = phoneMatch;
                    return wrapSpan("yellow", itemPart) + " " + wrapSpan("green", phonePart);
                }
            }

            if (line.includes("Dinheiro ($")) {
                const moneyMatch = line.match(/^(\d+: Dinheiro \()(\$\d+(?:,\d{3})*)(\) \(\d+g\))$/);
                if (moneyMatch) {
                    const [_, prefix, amount, suffix] = moneyMatch;
                    return wrapSpan("yellow", prefix) + wrapSpan("green", amount) + wrapSpan("yellow", suffix);
                }
            }
            return wrapSpan("yellow", line);
        }

        return replaceColorCodes(line);
    }

    function formatJailTime(line) {
        const pattern = /(You have) (.*?) (left in jail\.)/;
        const match = line.match(pattern);
        if (match) {
            return `<span class="white">${match[1]}</span> <span class="green">${match[2]}</span> <span class="white">${match[3]}</span>`;
        }
        return line;
    }

    function wrapSpan(className, content) {
    // Divide o conteúdo em palavras e espaços, mantendo os espaços.
    const parts = content.split(/(\s+)/);

    let html = '';
    let censoring = false;
    let censorBuffer = '';

    const flushCensor = () => {
        if (censorBuffer.length > 0) {
            // Envolve o conteúdo censurado inteiro em um único span
            html += `<span class="hidden censored-content" data-original="${escapeHtml(censorBuffer)}">${escapeHtml(censorBuffer)}</span>`;
            censorBuffer = '';
        }
    };

    parts.forEach(part => {
        if (part === '') return;

        // Verifica se a parte contém o caractere de censura '÷'
        if (part.includes('÷')) {
            for (const char of part) {
                if (char === '÷') {
                    censoring = !censoring;
                    if (!censoring) {
                        flushCensor();
                    }
                } else if (censoring) {
                    censorBuffer += char;
                } else {
                    // Se encontrar texto antes do início da censura na mesma "palavra"
                    html += `<span class="${className} colorable">${escapeHtml(char)}</span>`;
                }
            }
        } else if (censoring) {
            censorBuffer += part;
        } else if (/\s+/.test(part)) {
            // Se for um espaço, apenas adiciona
            html += part;
        } else {
            // Se for uma palavra, envolve em um único span
            html += `<span class="${className} colorable">${escapeHtml(part)}</span>`;
        }
    });

    flushCensor(); // Garante que qualquer censura no final seja adicionada

    return html;
}

function formatWeatherLine(line) {
    // Verifica se a linha é a de temperatura com condição do tempo
    if (line.startsWith("Temperatura:")) {
        const tempPattern = /^Temperatura:\s*([\d.]+°C)\s*\(([\d.]+°?F)\),\s*é\s*atualmente\s*([^.]+)\.?$/i;
        const tempMatch = line.match(tempPattern);
        if (tempMatch) {
            const [_, tempC, tempF, condition] = tempMatch;
            return wrapSpan("white", "Temperatura: ") +
                   wrapSpan("green", tempC) + " " +
                   wrapSpan("white", "(") +
                   wrapSpan("green", tempF) +
                   wrapSpan("white", "), é atualmente ") +
                   wrapSpan("green", condition) + ".";
        }
        return wrapSpan("white", "Temperatura: ") +
               wrapSpan("green", line.replace("Temperatura:", "").trim());
    }

    // Verifica se a linha é a de vento, umidade e chuva
    if (line.startsWith("Vento:")) {
        const windPattern = /^Vento:\s*([\d.]+)\s*km\/h\s*\(([\d.]+)\s*mph\),\s*umidade:\s*(\d+%)\s*,\s*precipitação de chuva:\s*([\d.]+)\s*mm\.?$/i;
        const windMatch = line.match(windPattern);
        if (windMatch) {
            const [_, windKmh, windMph, humidity, rain] = windMatch;
            return wrapSpan("white", "Vento: ") +
                   wrapSpan("green", windKmh + " km/h") + " " +
                   wrapSpan("white", "(") +
                   wrapSpan("green", windMph + " mph") +
                   wrapSpan("white", "), Umidade: ") +
                   wrapSpan("green", humidity) +
                   wrapSpan("white", ", Precipitação de chuva: ") +
                   wrapSpan("green", rain + " mm") + ".";
        }
        return wrapSpan("white", "Vento: ") +
               wrapSpan("green", line.replace("Vento:", "").trim());
    }

    // Ignora ou processa outras linhas, como "Previsão do tempo:"
    if (line.startsWith("Previsão do tempo")) {
        return wrapSpan("white", line.trim());
    }

    return null;
}

function isRadioLine(line) {
        return /\[S: \d+ \| CH: .+\]/.test(line);
    }

    function handleWhispers(line) {
        if (line.startsWith("(Carro)")) {
            return wrapSpan("yellow", line);
        }

        const groupWhisperPattern = /^[A-Z][a-z]+\s[A-Z][a-z]+\ssussurou para \d+\spessoas/i;
        const match = line.match(groupWhisperPattern);
        if (match) {
            const splitIndex = match.index + match[0].length;
            return `<span class="orange">${line.slice(0, splitIndex)}</span><span class="sussurra">${line.slice(splitIndex)}</span>`;
        }

        return wrapSpan("sussurra", line);
    }    

    function handleCellphone(line) {
        const hasExclamation = line.startsWith("!");
        const cleanLine = hasExclamation ? line.slice(1) : line;
        return wrapSpan(hasExclamation ? "yellow" : "white", cleanLine);
    }

    function handleGoods(line) {
        return wrapSpan(
            "yellow",
            line.replace(/(\$\d+)/, '<span class="green">$1</span>')
        );
    }

    function handleTransaction(line) {

        if (line.includes("/")) {
            line = line.replace(/\s*\(\d{2}\/[A-Z]{3}\/\d{4}\s+-\s+\d{2}:\d{2}:\d{2}\)\.?/, "");
            return wrapSpan("green", line + ".");
        }

        return wrapSpan("green", line);
    }

    function formatInfo(line) {
        const moneyMatch = line.match(/\$(\d+)/);
        const itemMatch = line.match(/took\s(.+?)\s\((\d+)\)\sfrom\s(the\s.+)\.$/i);

        if (moneyMatch) {
            const objectMatch = line.match(/from the (.+)\.$/i);
            return objectMatch ?
                `<span class="orange">Info:</span> <span class="white">You took</span> <span class="green">$${moneyMatch[1]}</span> <span class="white">from the ${objectMatch[1]}</span>.` :
                line;
        }

        if (itemMatch) {
            const itemName = itemMatch[1];
            const itemQuantity = itemMatch[2];
            const fromObject = itemMatch[3];

            return `<span class="orange">Info:</span> <span class="white">You took</span> <span class="white">${itemName}</span> <span class="white">(${itemQuantity})</span> <span class="white">from ${fromObject}</span>.`;
        }

        return line;
    }

    function formatSmsMessage(line) {
        // Match the pattern: (phone) Message from sender: content
        const match = line.match(/^\(([^)]+)\)\s+Message from ([^:]+):\s*(.+)$/);
        
        if (match) {
            const phone = match[1];
            const sender = match[2];
            const message = match[3];
            
            // Remove brackets only from the phone identifier, preserve them in the message
            const cleanPhone = phone.replace(/[\[\]]/g, '');
            
            return wrapSpan('yellow', `(${cleanPhone}) Message from ${sender}: ${message}`);
        }
        
        // Fallback: if pattern doesn't match, just remove brackets from the whole line
        line = line.replace(/[\[\]]/g, '');
        return wrapSpan('yellow', line);
    }

    function formatPhoneSet(line) {

        line = line.replace(/\[(?!INFO\])|\](?!)/g, '');

        line = line.replace('[INFO]', '<span class="green">[INFO]</span>');

        const infoTag = '<span class="green">[INFO]</span>';
        const restOfLine = line.replace(/\[INFO\]/, '').trim();
        return infoTag + ' <span class="white">' + restOfLine + '</span>';
    }

    function formatIncomingCall(line) {

        line = line.replace(/[\[\]]/g, '');

        const match = line.match(/\(([^)]+)\) Incoming call from (.+)\. Use (.+) to answer or (.+) to decline\./);
        if (match) {
            const parenthetical = match[1];
            const caller = match[2];
            const pickupCommand = match[3];
            const hangupCommand = match[4];

            return '<span class="yellow">(' + parenthetical + ')</span> <span class="white">Incoming call from </span><span class="yellow">' + caller + '</span><span class="white">. Use ' + pickupCommand + ' to answer or ' + hangupCommand + ' to decline.</span>';
        } else {
            return '<span class="white">' + line + '</span>';
        }
    }

    function colorInfoLine(line) {

        line = line.replace(/\[(?!INFO\])|(?<!INFO)\]/g, '');
        line = line.replace('[INFO]', '<span class="blue">[INFO]</span>');

        if (line.includes('You have received a contact')) {
            if (line.includes('/acceptnumber')) {
                return applyPhoneRequestFormatting(line);
            } else if (line.includes('/acceptcontact')) {
                return applyContactShareFormatting(line);
            }
        } else if (line.includes('You have shared your number with')) {
            return applyNumberShareFormatting(line);
        } else if (line.includes('You have shared')) {
            return applyContactSharedFormatting(line);
        }

        return '<span class="white">' + line + '</span>';
    }

    function applyPhoneRequestFormatting(line) {
        const pattern = /\[INFO\] You have received a contact \((.+), ([^\)]+)\) from (.+)\. Use (\/acceptnumber) to accept it\./;

        const match = line.match(pattern);

        if (match) {
            const contactName = match[1];
            const numbers = match[2];
            const sender = match[3];
            const acceptCommand = match[4];

            return '<span class="blue">[INFO]</span> <span class="white">You have received a contact (' + contactName + ', ' + numbers + ') from ' + sender + '. Use ' + acceptCommand + ' to accept it.</span>';
        } else {
            return line;
        }
    }

    function applyContactShareFormatting(line) {
        const pattern = /\[INFO\] You have received a contact \((.+), ([^\)]+)\) from (.+)\. Use (\/acceptcontact) to accept it\./;

        const match = line.match(pattern);

        if (match) {
            const contactName = match[1];
            const numbers = match[2];
            const sender = match[3];
            const acceptCommand = match[4];

            return '<span class="blue">[INFO]</span> <span class="white">You have received a contact (' + contactName + ', ' + numbers + ') from ' + sender + '. Use ' + acceptCommand + ' to accept it.</span>';
        } else {
            return line;
        }
    }

    function applyNumberShareFormatting(line) {
        const pattern = /\[INFO\] You have shared your number with (.+) under the name (.+)\./;

        const match = line.match(pattern);

        if (match) {
            const receiver = match[1];
            const name = match[2];

            return '<span class="blue">[INFO]</span> <span class="white">You have shared your number with ' + receiver + ' under the name ' + name + '.</span>';
        } else {
            return line;
        }
    }

    function applyContactSharedFormatting(line) {
        const pattern = /\[INFO\] You have shared (.+) \(([^\)]+)\) with (.+)\./;

        const match = line.match(pattern);

        if (match) {
            const contactName = match[1];
            const numbers = match[2];
            const receiver = match[3];

            return '<span class="blue">[INFO]</span> <span class="white">You have shared ' + contactName + ' (' + numbers + ') with ' + receiver + '.</span>';
        } else {
            return line;
        }
    }

    function formatVesselTraffic(line) {
        const vesselTrafficPattern = /\*\*\s*\[CH: VTS - Vessel Traffic Service\]/;

        if (vesselTrafficPattern.test(line)) {
            return `<span class="vesseltraffic">${line}</span>`;
        }

        return line;
    }

    function formatIntercom(line) {
        return line.replace(
            /\[(.*?) intercom\]: (.*)/i,
            '<span class="blue">[$1 Intercom]: $2</span>'
        );
    }

    function formatPhoneCursor(line) {
        return '<span class="white">Use <span class="yellow">/phonecursor (/pc)</span> to activate the cursor to use the phone.</span>';
    }

    function formatShown(line) {
        return `<span class="green">${line.replace(
            /their (.+)\./,
            'their <span class="white">$1</span>.'
        )}</span>`;
    }

    function replaceColorCodes(str) {
        return str
            .replace(
                /\{([A-Fa-f0-9]{6})\}/g,
                (_match, p1) => '<span style="color: #' + p1 + ';">'
            )
            .replace(/\{\/([A-Fa-f0-9]{6})\}/g, "</span>");
    }

    function colorMoneyLine(line) {
        return line
            .replace(
                /You have received (\$\d+(?:,\d{3})*(?:\.\d{1,3})?)/,
                '<span class="white">You have received </span><span class="green">$1</span>'
            )
            .replace(
                /from (.+) on your bank account\./,
                '<span class="white">from </span><span class="white">$1</span><span class="white"> on your bank account.</span>'
            );
    }

    function colorLocationLine(line) {
        return line.replace(
            /(You received a location from) (#\d+)(. Use )(\/removelocation)( to delete the marker\.)/,
            '<span class="green">$1 </span>' +
            '<span class="yellow">$2</span>' +
            '<span class="green">$3</span>' +
            '<span class="death">$4</span>' +
            '<span class="green">$5</span>'
        );
    }

    function formatRobbery(line) {
        return line
            .replace(/\/arob/, '<span class="blue">/arob</span>')
            .replace(/\/report/, '<span class="death">/report</span>')
            .replace(/You're being robbed, use (.+?) to show your inventory/, '<span class="white">You\'re being robbed, use </span><span class="blue">$1</span><span class="white"> to show your inventory</span>');
    }

    function formatDrugLab() {
        return '<span class="orange">[DRUG LAB]</span> <span class="white">Drug production has started.</span>';
    }

    function formatCharacterKill(line) {
        return (
            '<span class="blue">[Character kill]</span> <span class="death">' +
            line.slice(16) +
            "</span>"
        );
    }

    function formatDrugCut(line) {
        const drugCutPattern = /You've cut (.+?) x(\d+) into x(\d+)\./i;
        const match = line.match(drugCutPattern);

        if (match) {
            const drugName = match[1];
            const firstAmount = match[2];
            const secondAmount = match[3];

            return (
                `<span class="white">You've cut </span>` +
                `<span class="blue">${drugName}</span>` +
                `<span class="blue"> x${firstAmount}</span>` +
                `<span class="white"> into </span><span class="blue">x${secondAmount}</span>` +
                `<span class="blue">.</span>`
            );
        }
        return line;
    }

    function formatPropertyRobbery(line) {
        const robberyPattern = /\[PROPERTY ROBBERY\](.*?)(\$[\d,]+)(.*)/;
        const match = line.match(robberyPattern);

        if (match) {
            const textBeforeAmount = match[1];
            const amount = match[2];
            const textAfterAmount = match[3];

            return `<span class="green">[PROPERTY ROBBERY]</span>${textBeforeAmount}<span class="green">${amount}</span>${textAfterAmount}`;
        }

        return line;
    }

    function formatDrugEffect(line) {
        const pattern = /You've just taken (.+?)! You will feel the effects of the drug soon\./;
        const match = line.match(pattern);

        if (match) {
            const drugName = match[1];
            return `<span class="white">You've just taken </span><span class="green">${drugName}</span><span class="white">! You will feel the effects of the drug soon.</span>`;
        }

        return line;
    }

    function formatPrisonPA(line) {
        const pattern = /^\*\* \[PRISON PA\].*\*\*$/;
        if (pattern.test(line)) {
            return `<span class="blue">${line}</span>`;
        }
        return line;
    }

    function formatCashTap(line) {
        if (line.includes("[CASHTAP]")) {
            return line.replace(
                /\[CASHTAP\]/g,
                '<span class="green">[CASHTAP]</span>'
            ).replace(
                /^(.*?)(<span class="green">\[CASHTAP\]<\/span>)(.*)$/,
                '<span class="white">$1</span>$2<span class="white">$3</span>'
            );
        }
        return line;
    }

    /**
     * Formats police MDC (Mobile Data Computer) messages with blue highlighting
     * @param {string} line - The line to format
     * @returns {string} The formatted line
     */
    function formatPoliceMDC(line) {
        if (line.includes("[POLICE MDC]")) {
            return line.replace(
                /\[POLICE MDC\]/g,
                '<span class="blue">[POLICE MDC]</span>'
            ).replace(
                /^(.*?)(<span class="blue">\[POLICE MDC\]<\/span>)(.*)$/,
                '<span class="white">$1</span>$2<span class="white">$3</span>'
            );
        }
        return line;
    }

    function formatCardReader(line) {
        const [prefix, rest] = line.split(":");
        const moneyMatch = rest.match(/\$(\d+)/);
        const money = moneyMatch ? moneyMatch[0] : "";

        if (line.includes("offers you a card reader")) {

            const nameEnd = rest.indexOf(" offers");
            const name = rest.substring(0, nameEnd);

            return wrapSpan("orange", "Info:") + wrapSpan("yellow", name) + rest.substring(nameEnd, rest.lastIndexOf(money)) + wrapSpan("green", money) + "!";
        }

        if (line.includes("swiped your card through the reader")) {

            const businessStart = rest.indexOf("reader of ") + "reader of ".length;
            const businessEnd = rest.indexOf(" for an amount");
            const business = rest.substring(businessStart, businessEnd);

            return wrapSpan("orange", "Info:") + rest.substring(0, businessStart) + wrapSpan("yellow", business) + " for an amount of " + wrapSpan("green", money) + "!";
        }

        if (line.includes("offered your card reader to")) {

            const nameStart = rest.indexOf("reader to ") + "reader to ".length;
            const nameEnd = rest.indexOf(" for an amount");
            const name = rest.substring(nameStart, nameEnd);

            return wrapSpan("orange", "Info:") + rest.substring(0, nameStart) + wrapSpan("yellow", name) + " for an amount of " + wrapSpan("green", money) + ". Wait for them to accept!";
        }

        if (line.includes("accepted the card payment of")) {

            const nameStart = rest.indexOf("payment of ") + "payment of ".length;
            const nameEnd = rest.indexOf(" for an amount");
            const name = rest.substring(nameStart, nameEnd);

            return wrapSpan("orange", "Info:") + rest.substring(0, nameStart) + wrapSpan("yellow", name) + " for an amount of " + wrapSpan("green", money) + "!";
        }
    }

    function cleanUp() {
        $output.find(".generated").each(function() {
            let html = $(this).html();
            html = html.replace(/<br>\s*<br>/g, "<br>");
            html = html.replace(/^<br>|<br>$/g, "");
            html = html.replace(/<span[^>]*>\s*<\/span>/g, "");
            $(this).html(html);
        });
        applyStyles();
    }

    function applyStyles() {
        $(".generated:first").css({
            "margin-top": "0",
            "padding-top": "1px",
        });
        $(".generated:last").css({
            "padding-bottom": "1px",
            "margin-bottom": "0",
        });
        $(".generated").css("background-color", "transparent");

        if (applyBackground) {
            $(".generated").css("background-color", "#000000");
        }
    }

    function copyCensorChar() {

        if (typeof copyToClipboard === 'function') {
            copyToClipboard("÷", this);
        } else {

            const censorChar = "÷";
            try {

                const textarea = document.createElement('textarea');
                textarea.value = censorChar;

                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);

                textarea.focus();
                textarea.select();

                const successful = document.execCommand('copy');
                document.body.removeChild(textarea);

                if (successful) {
                    const $btn = $(this);
                    const originalBg = $btn.css("background-color");
                    const originalText = $btn.text();

                    $btn.css("background-color", "#a8f0c6").text("Copied!");

                    setTimeout(() => {
                        $btn.css("background-color", originalBg).text(originalText);
                    }, 800);
                }
            } catch (err) {
                console.error('Failed to copy: ', err);
            }
        }
    }

    processOutput(); 
});