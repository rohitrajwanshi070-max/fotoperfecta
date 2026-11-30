"use strict";

    // SECURITY LIMITS
    const MAX_FILE_SIZE = 20 * 1024 * 1024;
    const MAX_IMAGE_PIXELS = 25000000;
    const MAX_IMAGE_DIMENSION = 10000;

    // MAIN ELEMENTS
    const fileInput = document.getElementById("fileInput");
    const dropZone = document.getElementById("dropZone");
    const selectPhotoBtn = document.getElementById("selectPhotoBtn");

    const previewCanvas = document.getElementById("previewCanvas");
    const previewPlaceholder = document.getElementById("previewPlaceholder");
    const previewCtx = previewCanvas.getContext("2d");

    const downloadBtn = document.getElementById("downloadBtn");
    const positionSlider = document.getElementById("positionSlider");
    const buttonText = document.getElementById("buttonText");
    const status = document.getElementById("status");

    let originalImage = null;
    let originalFile = null;
    let currentObjectURL = null;
    let isProcessing = false;

    let currentRatio = 35 / 45;
    let currentPreset = "Pasaporte estándar";

    // CURRENT YEAR
    document.getElementById("year").textContent =
      new Date().getFullYear();

    // OPEN FILE SELECTOR
    selectPhotoBtn.addEventListener("click", (event) => {
      event.stopPropagation();

      if (!isProcessing) {
        fileInput.click();
      }
    });

    dropZone.addEventListener("click", (event) => {
      if (
        event.target === selectPhotoBtn ||
        isProcessing
      ) {
        return;
      }

      fileInput.click();
    });

    // FILE INPUT
    fileInput.addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];

      if (file) {
        loadImage(file);
      }
    });

    // DRAG AND DROP
    dropZone.addEventListener("dragover", (event) => {
      event.preventDefault();

      if (!isProcessing) {
        dropZone.classList.add("dragover");
      }
    });

    dropZone.addEventListener("dragleave", () => {
      dropZone.classList.remove("dragover");
    });

    dropZone.addEventListener("drop", (event) => {
      event.preventDefault();
      dropZone.classList.remove("dragover");

      if (isProcessing) return;

      const file = event.dataTransfer.files &&
                   event.dataTransfer.files[0];

      if (file) {
        loadImage(file);
      }
    });

    // LOAD AND VALIDATE IMAGE
    function loadImage(file) {

      const validTypes = ["image/jpeg", "image/png"];

      if (!file || !validTypes.includes(file.type)) {
        alert("Formato no válido. Selecciona una fotografía JPG o PNG.");
        fileInput.value = "";
        return;
      }

      if (file.size === 0 || file.size > MAX_FILE_SIZE) {
        alert("El archivo debe tener un tamaño entre 1 byte y 20 MB.");
        fileInput.value = "";
        return;
      }

      // Release previous image URL
      if (currentObjectURL) {
        URL.revokeObjectURL(currentObjectURL);
        currentObjectURL = null;
      }

      const objectURL = URL.createObjectURL(file);
      currentObjectURL = objectURL;

      const img = new Image();

      img.onload = () => {

        const width = img.naturalWidth;
        const height = img.naturalHeight;

        // Check image dimensions after decoding
        if (
          !width ||
          !height ||
          width > MAX_IMAGE_DIMENSION ||
          height > MAX_IMAGE_DIMENSION ||
          width * height > MAX_IMAGE_PIXELS
        ) {
          URL.revokeObjectURL(objectURL);
          currentObjectURL = null;

          img.src = "";

          alert(
            "La imagen es demasiado grande. Utiliza una imagen de máximo 25 megapíxeles."
          );

          fileInput.value = "";
          return;
        }

        originalImage = img;
        originalFile = file;

        document.getElementById("fileName").textContent = file.name;

        document.getElementById("fileSize").textContent =
          "Tamaño original: " + formatSize(file.size) +
          " · Dimensiones: " + width + " × " +
          height + " píxeles";

        document.getElementById("fileInfo").classList.remove("hidden");

        previewPlaceholder.classList.add("hidden");
        previewCanvas.classList.remove("hidden");

        downloadBtn.disabled = false;

        document.getElementById("resultInfo").classList.add("hidden");
        status.textContent = "";

        renderPreview();
      };

      img.onerror = () => {

        URL.revokeObjectURL(objectURL);

        if (currentObjectURL === objectURL) {
          currentObjectURL = null;
        }

        img.src = "";

        alert(
          "No se pudo abrir la fotografía. Comprueba que el archivo sea válido y no esté dañado."
        );

        fileInput.value = "";
      };

      img.src = objectURL;
    }

    // REMOVE IMAGE
    document.getElementById("removeImageBtn").addEventListener("click", () => {

      if (isProcessing) return;

      originalImage = null;
      originalFile = null;

      if (currentObjectURL) {
        URL.revokeObjectURL(currentObjectURL);
        currentObjectURL = null;
      }

      fileInput.value = "";

      document.getElementById("fileInfo").classList.add("hidden");
      document.getElementById("resultInfo").classList.add("hidden");

      previewCanvas.classList.add("hidden");
      previewPlaceholder.classList.remove("hidden");

      downloadBtn.disabled = true;

      positionSlider.value = 50;

      status.textContent = "";

      previewCtx.clearRect(
        0,
        0,
        previewCanvas.width,
        previewCanvas.height
      );

      previewCanvas.width = 0;
      previewCanvas.height = 0;
    });

    // PHOTO PRESETS
    document.querySelectorAll(".preset").forEach((button) => {

      button.addEventListener("click", () => {

        if (isProcessing) return;

        document.querySelectorAll(".preset").forEach((btn) => {
          btn.classList.remove("active");
        });

        button.classList.add("active");

        currentRatio = Number(button.dataset.ratio);
        currentPreset = button.dataset.name;

        if (originalImage) {
          renderPreview();
        }
      });
    });

    // POSITION SLIDER
    positionSlider.addEventListener("input", () => {

      if (originalImage && !isProcessing) {
        renderPreview();
      }
    });

    // CROP CALCULATION
    function getCrop() {

      if (!originalImage) {
        throw new Error("No hay ninguna fotografía seleccionada.");
      }

      const imgW = originalImage.naturalWidth;
      const imgH = originalImage.naturalHeight;

      let cropW;
      let cropH;

      if (imgW / imgH > currentRatio) {
        cropH = imgH;
        cropW = cropH * currentRatio;
      } else {
        cropW = imgW;
        cropH = cropW / currentRatio;
      }

      const maxY = imgH - cropH;
      const offsetY = maxY * (Number(positionSlider.value) / 100);
      const cropX = (imgW - cropW) / 2;

      return {
        x: cropX,
        y: offsetY,
        width: cropW,
        height: cropH
      };
    }

    // LIVE PREVIEW
    // Show the complete original image and mark the selected crop area.
    function renderPreview() {

      if (!originalImage) return;

      const imageWidth = originalImage.naturalWidth;
      const imageHeight = originalImage.naturalHeight;
      const maxPreviewWidth = 400;
      const maxPreviewHeight = 320;
      const scale = Math.min(
        maxPreviewWidth / imageWidth,
        maxPreviewHeight / imageHeight
      );

      const previewWidth = Math.max(1, Math.round(imageWidth * scale));
      const previewHeight = Math.max(1, Math.round(imageHeight * scale));
      const crop = getCrop();

      previewCanvas.width = previewWidth;
      previewCanvas.height = previewHeight;
      previewCanvas.style.maxWidth = "100%";
      previewCanvas.style.maxHeight = maxPreviewHeight + "px";
      previewCanvas.style.width = "auto";
      previewCanvas.style.height = "auto";

      previewCtx.clearRect(0, 0, previewWidth, previewHeight);

      // Fit the entire source image inside the preview without cropping it.
      previewCtx.drawImage(
        originalImage,
        0,
        0,
        previewWidth,
        previewHeight
      );

      // Convert the real crop coordinates to preview coordinates.
      const frameX = crop.x * scale;
      const frameY = crop.y * scale;
      const frameWidth = crop.width * scale;
      const frameHeight = crop.height * scale;

      // Dim everything outside the selected output frame.
      previewCtx.fillStyle = "rgba(15, 23, 42, 0.48)";
      previewCtx.fillRect(0, 0, previewWidth, frameY);
      previewCtx.fillRect(
        0,
        frameY + frameHeight,
        previewWidth,
        previewHeight - frameY - frameHeight
      );
      previewCtx.fillRect(0, frameY, frameX, frameHeight);
      previewCtx.fillRect(
        frameX + frameWidth,
        frameY,
        previewWidth - frameX - frameWidth,
        frameHeight
      );

      // Clearly outline the exact area that will be exported.
      previewCtx.save();
      previewCtx.strokeStyle = "#ffffff";
      previewCtx.lineWidth = Math.max(1.5, previewWidth / 250);
      previewCtx.setLineDash([]);
      previewCtx.strokeRect(
        frameX + 0.5,
        frameY + 0.5,
        Math.max(0, frameWidth - 1),
        Math.max(0, frameHeight - 1)
      );

      // Subtle thirds guide inside the crop frame.
      previewCtx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      previewCtx.lineWidth = 1;
      previewCtx.beginPath();
      previewCtx.moveTo(frameX + frameWidth / 3, frameY);
      previewCtx.lineTo(frameX + frameWidth / 3, frameY + frameHeight);
      previewCtx.moveTo(frameX + (frameWidth * 2) / 3, frameY);
      previewCtx.lineTo(frameX + (frameWidth * 2) / 3, frameY + frameHeight);
      previewCtx.moveTo(frameX, frameY + frameHeight / 3);
      previewCtx.lineTo(frameX + frameWidth, frameY + frameHeight / 3);
      previewCtx.moveTo(frameX, frameY + (frameHeight * 2) / 3);
      previewCtx.lineTo(frameX + frameWidth, frameY + (frameHeight * 2) / 3);
      previewCtx.stroke();
      previewCtx.restore();
    }

    // CANVAS TO BLOB
    function canvasToBlob(canvas, type, quality) {

      return new Promise((resolve, reject) => {

        canvas.toBlob((blob) => {

          if (blob) {
            resolve(blob);
          } else {
            reject(
              new Error("No se pudo generar el archivo de imagen.")
            );
          }

        }, type, quality);

      });
    }

    // FILE SIZE FORMAT
    function formatSize(bytes) {

      if (bytes < 1024) {
        return bytes + " bytes";
      }

      return (bytes / 1024).toFixed(2) + " KB";
    }

    // COMPRESS AND DOWNLOAD
    downloadBtn.addEventListener("click", async () => {

      if (!originalImage || isProcessing) {
        return;
      }

      isProcessing = true;
      downloadBtn.disabled = true;
      selectPhotoBtn.disabled = true;

      buttonText.textContent = "Procesando fotografía...";

      status.textContent =
        "Estamos optimizando tu fotografía. Espera un momento...";

      document.getElementById("resultInfo").classList.add("hidden");

      let canvas = null;
      let downloadURL = null;

      try {

        const targetKB = Number(
          document.getElementById("targetSize").value
        );

        const format = document.getElementById("outputFormat").value;

        if (![50, 100, 200].includes(targetKB)) {
          throw new Error("El tamaño seleccionado no es válido.");
        }

        if (!["image/jpeg", "image/png"].includes(format)) {
          throw new Error("El formato seleccionado no es válido.");
        }

        const crop = getCrop();
        const maxBytes = targetKB * 1024;

        let outputWidth = 700;
        let outputHeight = Math.round(
          outputWidth / currentRatio
        );

        const MAX_DIMENSION = 2000;

        if (outputHeight > MAX_DIMENSION) {
          outputHeight = MAX_DIMENSION;
          outputWidth = Math.round(
            outputHeight * currentRatio
          );
        }

        canvas = document.createElement("canvas");

        const ctx = canvas.getContext("2d", {
          alpha: format === "image/png"
        });

        if (!ctx) {
          throw new Error("Tu navegador no pudo iniciar el editor de imágenes.");
        }

        let finalBlob = null;
        let finalWidth = outputWidth;
        let finalHeight = outputHeight;
        let success = false;

        // COMPRESSION ATTEMPTS
        for (let resize = 0; resize < 8; resize++) {

          canvas.width = outputWidth;
          canvas.height = outputHeight;

          if (format === "image/jpeg") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, outputWidth, outputHeight);
          } else {
            ctx.clearRect(0, 0, outputWidth, outputHeight);
          }

          ctx.drawImage(
            originalImage,
            crop.x,
            crop.y,
            crop.width,
            crop.height,
            0,
            0,
            outputWidth,
            outputHeight
          );

          const qualities = format === "image/jpeg"
            ? [0.92, 0.85, 0.78, 0.70, 0.60, 0.50, 0.40, 0.30, 0.20]
            : [1];

          for (const quality of qualities) {

            const blob = await canvasToBlob(
              canvas,
              format,
              quality
            );

            if (!finalBlob || blob.size < finalBlob.size) {
              finalBlob = blob;
              finalWidth = outputWidth;
              finalHeight = outputHeight;
            }

            if (blob.size <= maxBytes) {
              finalBlob = blob;
              finalWidth = outputWidth;
              finalHeight = outputHeight;
              success = true;
              break;
            }
          }

          if (success) {
            break;
          }

          outputWidth = Math.max(
            100,
            Math.round(outputWidth * 0.8)
          );

          outputHeight = Math.max(
            100,
            Math.round(outputHeight * 0.8)
          );
        }

        if (!finalBlob) {
          throw new Error(
            "No se pudo generar la fotografía. Inténtalo nuevamente."
          );
        }

        // DOWNLOAD
        const extension = format === "image/png" ? "png" : "jpg";

        downloadURL = URL.createObjectURL(finalBlob);

        const link = document.createElement("a");

        link.href = downloadURL;

        link.download =
          "fotografia-pasaporte-" +
          Date.now() + "." + extension;

        document.body.appendChild(link);
        link.click();
        link.remove();

        // RESULT INFORMATION
        const actualKB = (finalBlob.size / 1024).toFixed(2);

        document.getElementById("resultDetails").textContent =
          "Tamaño final: " + actualKB + " KB. " +
          "Formato: " + extension.toUpperCase() + ". " +
          "Dimensiones: " + finalWidth + " × " +
          finalHeight + " píxeles. " +
          "Tamaño seleccionado: " + currentPreset + ".";

        document.getElementById("resultInfo").classList.remove("hidden");

        if (success) {
          status.textContent =
            "¡Tu fotografía está lista! La descarga se ha iniciado correctamente.";
        } else {
          status.textContent =
            "La fotografía se ha descargado, pero no fue posible alcanzar el límite seleccionado. Prueba con otro formato o un tamaño máximo mayor.";
        }

      } catch (error) {

        console.error("Photo processing error:", error);

        status.textContent =
          "Se produjo un error al procesar la fotografía. Inténtalo de nuevo.";

      } finally {

        if (downloadURL) {
          URL.revokeObjectURL(downloadURL);
        }

        if (canvas) {
          canvas.width = 0;
          canvas.height = 0;
        }

        isProcessing = false;

        downloadBtn.disabled = !originalImage;
        selectPhotoBtn.disabled = false;

        buttonText.textContent = "↓ Comprimir y descargar";
      }
    });

    // CLEAN UP WHEN PAGE IS CLOSED
    window.addEventListener("pagehide", () => {

      if (currentObjectURL) {
        URL.revokeObjectURL(currentObjectURL);
        currentObjectURL = null;
      }
    });

