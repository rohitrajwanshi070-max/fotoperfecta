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
    let zoomFactor = 1;
    let panX = 0;
    let panY = 0;
    let isDraggingPreview = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const zoomSlider = document.getElementById("zoomSlider");
    const zoomValue = document.getElementById("zoomValue");
    const resetAdjustmentsBtn = document.getElementById("resetAdjustmentsBtn");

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

      const supportedImageExtension = /\\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tif|tiff)$/i.test(file && file.name ? file.name : "");
      const isSvg = file && (file.type === "image/svg+xml" || /\\.svg$/i.test(file.name));
      const isImageCandidate = file && !isSvg && ((file.type && file.type.startsWith("image/")) || supportedImageExtension);

      if (!isImageCandidate) {
        alert("Formato no válido. Selecciona un archivo de imagen compatible, como JPG, PNG, WebP, GIF, BMP o AVIF.");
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
        resetImageAdjustment();

        document.getElementById("fileName").textContent = file.name;

        document.getElementById("fileSize").textContent =
          "Formato: " + ((file.type || file.name.split(".").pop().toUpperCase()).toUpperCase()) + " · Tamaño original: " + formatSize(file.size) +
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
          "Este formato no es compatible con el navegador o el archivo está dañado. Prueba con JPG, PNG o WebP."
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
      resetImageAdjustment();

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
        resetImageAdjustment();

        if (originalImage) {
          renderPreview();
        }
      });
    });

    // IMAGE ADJUSTMENT
    function resetImageAdjustment() {
      zoomFactor = 1;
      panX = 0;
      panY = 0;
      zoomSlider.value = "1";
      zoomValue.textContent = "100 %";
      positionSlider.value = "50";
    }

    function getImagePlacement(canvasWidth, canvasHeight) {
      const imageWidth = originalImage.naturalWidth;
      const imageHeight = originalImage.naturalHeight;
      const fitScale = Math.min(
        canvasWidth / imageWidth,
        canvasHeight / imageHeight
      );
      const scale = fitScale * zoomFactor;
      const drawWidth = imageWidth * scale;
      const drawHeight = imageHeight * scale;
      const overflowX = Math.max(0, drawWidth - canvasWidth);
      const overflowY = Math.max(0, drawHeight - canvasHeight);

      return {
        x: (canvasWidth - drawWidth) / 2 - panX * overflowX / 2,
        y: (canvasHeight - drawHeight) / 2 - panY * overflowY / 2,
        width: drawWidth,
        height: drawHeight,
        overflowX,
        overflowY
      };
    }

    function drawAdjustedImage(ctx, canvasWidth, canvasHeight) {
      const placement = getImagePlacement(canvasWidth, canvasHeight);

      // White canvas preserves the complete photo at the default Fit setting.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.drawImage(
        originalImage,
        placement.x,
        placement.y,
        placement.width,
        placement.height
      );

      return placement;
    }

    // Vertical position slider
    positionSlider.addEventListener("input", () => {
      if (originalImage && !isProcessing) {
        panY = (Number(positionSlider.value) - 50) / 50;
        renderPreview();
      }
    });

    // Zoom control
    zoomSlider.addEventListener("input", () => {
      if (!originalImage || isProcessing) return;
      zoomFactor = Number(zoomSlider.value);
      zoomValue.textContent = Math.round(zoomFactor * 100) + " %";
      renderPreview();
    });

    // Reset zoom and image position
    resetAdjustmentsBtn.addEventListener("click", () => {
      if (isProcessing) return;
      resetImageAdjustment();
      if (originalImage) renderPreview();
    });

    // Drag the photo directly inside the preview (mouse, pen or touch).
    previewCanvas.style.cursor = "grab";
    previewCanvas.style.touchAction = "none";

    previewCanvas.addEventListener("pointerdown", (event) => {
      if (!originalImage || isProcessing) return;
      isDraggingPreview = true;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      previewCanvas.setPointerCapture(event.pointerId);
      previewCanvas.style.cursor = "grabbing";
      event.preventDefault();
    });

    previewCanvas.addEventListener("pointermove", (event) => {
      if (!isDraggingPreview || !originalImage || isProcessing) return;

      const rect = previewCanvas.getBoundingClientRect();
      const canvasScaleX = previewCanvas.width / rect.width;
      const canvasScaleY = previewCanvas.height / rect.height;
      const deltaX = (event.clientX - lastPointerX) * canvasScaleX;
      const deltaY = (event.clientY - lastPointerY) * canvasScaleY;
      const placement = getImagePlacement(previewCanvas.width, previewCanvas.height);

      if (placement.overflowX > 0) {
        panX = Math.max(-1, Math.min(1, panX - (2 * deltaX / placement.overflowX)));
      }
      if (placement.overflowY > 0) {
        panY = Math.max(-1, Math.min(1, panY - (2 * deltaY / placement.overflowY)));
        positionSlider.value = String(Math.round(50 + panY * 50));
      }

      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      renderPreview();
      previewCanvas.style.cursor = "grabbing";
      event.preventDefault();
    });

    function stopPreviewDrag() {
      isDraggingPreview = false;
      previewCanvas.style.cursor = "grab";
    }

    previewCanvas.addEventListener("pointerup", stopPreviewDrag);
    previewCanvas.addEventListener("pointercancel", stopPreviewDrag);
    previewCanvas.addEventListener("lostpointercapture", stopPreviewDrag);

    // LIVE PREVIEW: exact output ratio, with Fit as the no-crop default.
    function renderPreview() {
      if (!originalImage) return;

      const maxPreviewWidth = 320;
      const maxPreviewHeight = 340;
      const previewWidth = Math.max(
        120,
        Math.min(maxPreviewWidth, Math.round(maxPreviewHeight * currentRatio))
      );
      const previewHeight = Math.max(1, Math.round(previewWidth / currentRatio));

      previewCanvas.width = previewWidth;
      previewCanvas.height = previewHeight;
      previewCanvas.style.maxWidth = "100%";
      previewCanvas.style.maxHeight = maxPreviewHeight + "px";
      previewCanvas.style.width = "auto";
      previewCanvas.style.height = "auto";

      drawAdjustedImage(previewCtx, previewWidth, previewHeight);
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

          // Use exactly the same Fit/zoom/drag placement as the live preview.
          // White background is intentional so the full source photo is retained.
          drawAdjustedImage(ctx, outputWidth, outputHeight);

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

