
"use strict";

var canvas;
var gl;
var program;

var ambientProduct;
var diffuseProduct;
var specularProduct;

// 얼굴 텍스처 관련 변수
var faceTexture;
var useFaceTextureLoc;

var useBellMarkLoc;

var numTimesToSubdivide = 3;
var index = 0;

var pointsArray = [];
var normalsArray = [];

var near = -10;
var far = 10;
var radius = 4.0;
var theta = 0.0;
var phi = 0.0;
var dr = 5.0 * Math.PI / 180.0;

var left = -3.0;
var right = 3.0;
var ytop = 3.0;
var bottom = -3.0;

var va = vec4(0.0, 0.0, -1.0, 1);
var vb = vec4(0.0, 0.942809, 0.333333, 1);
var vc = vec4(-0.816497, -0.471405, 0.333333, 1);
var vd = vec4(0.816497, -0.471405, 0.333333, 1);

var lightPosition = vec4(1.0, 1.0, 1.0, 0.0);
var lightAmbient = vec4(0.2, 0.2, 0.2, 1.0);
var lightDiffuse = vec4(1.0, 1.0, 1.0, 1.0);
var lightSpecular = vec4(1.0, 1.0, 1.0, 1.0);

var materialAmbient = vec4(1.0, 0.0, 1.0, 1.0);
var materialDiffuse = vec4(1.0, 0.8, 0.0, 1.0);
var materialSpecular = vec4(1.0, 1.0, 1.0, 1.0);
var materialShininess = 20.0;

var modelViewMatrix, projectionMatrix;
var modelViewMatrixLoc, projectionMatrixLoc;

var normalMatrix, normalMatrixLoc;

var eye;
var at = vec3(0.0, 0.0, 0.0);
var up = vec3(0.0, 1.0, 0.0);


// 구형 메시의 삼각형 정점과 법선 저장
function triangle(a, b, c) {

    pointsArray.push(a);
    pointsArray.push(b);
    pointsArray.push(c);

    normalsArray.push(a[0], a[1], a[2], 0.0);
    normalsArray.push(b[0], b[1], b[2], 0.0);
    normalsArray.push(c[0], c[1], c[2], 0.0);

    index += 3;
}


// 삼각형을 재귀적으로 분할
function divideTriangle(a, b, c, count) {

    if (count > 0) {

        var ab = mix(a, b, 0.5);
        var ac = mix(a, c, 0.5);
        var bc = mix(b, c, 0.5);

        ab = normalize(ab, true);
        ac = normalize(ac, true);
        bc = normalize(bc, true);

        divideTriangle(a, ab, ac, count - 1);
        divideTriangle(ab, b, bc, count - 1);
        divideTriangle(bc, c, ac, count - 1);
        divideTriangle(ab, bc, ac, count - 1);
    }
    else {
        triangle(a, b, c);
    }
}


// 정사면체를 이용하여 구 생성
function tetrahedron(a, b, c, d, n) {

    divideTriangle(a, b, c, n);
    divideTriangle(d, c, b, n);
    divideTriangle(a, d, b, n);
    divideTriangle(a, c, d, n);
}


window.onload = function init() {

    canvas = document.getElementById("gl-canvas");

    gl = WebGLUtils.setupWebGL(canvas);

    if (!gl) {
        alert("WebGL isn't available");
        return;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(1.0, 1.0, 1.0, 1.0);

    gl.enable(gl.DEPTH_TEST);

    // Shader 프로그램 설정
    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    useBellMarkLoc = gl.getUniformLocation(program, "useBellMark");
    gl.uniform1i(useBellMarkLoc, 0);

    // 얼굴 텍스처 생성 및 연결
    createFaceTexture();

    useFaceTextureLoc = gl.getUniformLocation(
        program, "useFaceTexture"
    );

    gl.uniform1i(
        gl.getUniformLocation(program, "faceTexture"), 0
    );

    gl.uniform1i(useFaceTextureLoc, 0);

    ambientProduct = mult(lightAmbient, materialAmbient);
    diffuseProduct = mult(lightDiffuse, materialDiffuse);
    specularProduct = mult(lightSpecular, materialSpecular);

    tetrahedron(va, vb, vc, vd, numTimesToSubdivide);

    // 법선 버퍼
    var nBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        flatten(normalsArray),
        gl.STATIC_DRAW
    );

    var vNormal = gl.getAttribLocation(program, "vNormal");
    gl.vertexAttribPointer(vNormal, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vNormal);

    // 정점 버퍼
    var vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        flatten(pointsArray),
        gl.STATIC_DRAW
    );

    var vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    modelViewMatrixLoc = gl.getUniformLocation(
        program, "modelViewMatrix"
    );

    projectionMatrixLoc = gl.getUniformLocation(
        program, "projectionMatrix"
    );

    normalMatrixLoc = gl.getUniformLocation(
        program, "normalMatrix"
    );

    // 카메라 조절 버튼
    document.getElementById("Button0").onclick = function() {
        radius *= 2.0;
    };

    document.getElementById("Button1").onclick = function() {
        radius *= 0.5;
    };

    document.getElementById("Button2").onclick = function() {
        theta += dr;
    };

    document.getElementById("Button3").onclick = function() {
        theta -= dr;
    };

    document.getElementById("Button4").onclick = function() {
        phi += dr;
    };

    document.getElementById("Button5").onclick = function() {
        phi -= dr;
    };

    // 구 분할 횟수 증가
    document.getElementById("Button6").onclick = function() {
        numTimesToSubdivide++;
        index = 0;
        pointsArray = [];
        normalsArray = [];
        init();
    };

    // 구 분할 횟수 감소
    document.getElementById("Button7").onclick = function() {
        if (numTimesToSubdivide) {
            numTimesToSubdivide--;
        }

        index = 0;
        pointsArray = [];
        normalsArray = [];
        init();
    };

    // 조명 관련 변수 전달
    gl.uniform4fv(
        gl.getUniformLocation(program, "ambientProduct"),
        flatten(ambientProduct)
    );

    gl.uniform4fv(
        gl.getUniformLocation(program, "diffuseProduct"),
        flatten(diffuseProduct)
    );

    gl.uniform4fv(
        gl.getUniformLocation(program, "specularProduct"),
        flatten(specularProduct)
    );

    gl.uniform4fv(
        gl.getUniformLocation(program, "lightPosition"),
        flatten(lightPosition)
    );

    gl.uniform1f(
        gl.getUniformLocation(program, "shininess"),
        materialShininess
    );

    render();
};


// 그릴 때 물체의 색을 바꾸기 위한 함수
function setMaterial(a, d, s) {

    materialAmbient = a;
    materialDiffuse = d;
    materialSpecular = s;

    ambientProduct = mult(lightAmbient, materialAmbient);
    diffuseProduct = mult(lightDiffuse, materialDiffuse);
    specularProduct = mult(lightSpecular, materialSpecular);

    gl.uniform4fv(
        gl.getUniformLocation(program, "ambientProduct"),
        flatten(ambientProduct)
    );

    gl.uniform4fv(
        gl.getUniformLocation(program, "diffuseProduct"),
        flatten(diffuseProduct)
    );

    gl.uniform4fv(
        gl.getUniformLocation(program, "specularProduct"),
        flatten(specularProduct)
    );
}


// 구형 메시의 위치와 크기를 조절하여 각 부위를 그리는 함수
function drawPart(viewMatrix, x, y, z, sx, sy, sz) {

    modelViewMatrix = mult(
        viewMatrix,
        mult(
            translate(x, y, z),
            scalem(sx, sy, sz)
        )
    );

    gl.uniformMatrix4fv(
        modelViewMatrixLoc,
        false,
        flatten(modelViewMatrix)
    );

    gl.drawArrays(gl.TRIANGLES, 0, index);
}


// PNG 이미지를 불러와 얼굴 텍스처를 생성하는 함수
function createFaceTexture() {

    faceTexture = gl.createTexture();

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, faceTexture);

    // 이미지 로딩 전 임시 투명 텍스처
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([0, 0, 0, 0])
    );

    // 텍스처 확대 및 축소 설정
    gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR
    );

    gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MAG_FILTER,
        gl.LINEAR
    );

    // 텍스처 경계 설정
    gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_WRAP_S,
        gl.CLAMP_TO_EDGE
    );

    gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_WRAP_T,
        gl.CLAMP_TO_EDGE
    );

    // 얼굴 PNG 이미지 불러오기
    var image = new Image();

    image.onload = function() {

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, faceTexture);

        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

        gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            image
        );

        console.log("얼굴 텍스처 로딩 완료");
    };

    image.onerror = function() {
        console.error("얼굴 이미지 파일을 불러오지 못했습니다.");
    };

    image.src = "./textures/face.png";
}


// 아기 우사기 모델 렌더링
function render() {

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // 토끼 색상
    var yellowAmbient = vec4(1.0, 0.9, 0.6, 1.0);
    var yellowDiffuse = vec4(1.0, 0.9, 0.6, 1.0);
    var yellowSpecular = vec4(0.2, 0.2, 0.2, 1.0);

    // 빨간 코 색상
    var redAmbient = vec4(0.7, 0.0, 0.0, 1.0);
    var redDiffuse = vec4(1.0, 0.1, 0.1, 1.0);
    var redSpecular = vec4(1.0, 1.0, 1.0, 1.0);

    // 노란 방울 색상
    var bellAmbient = vec4(0.8, 0.6, 0.0, 1.0);
    var bellDiffuse = vec4(1.0, 0.8, 0.0, 1.0);
    var bellSpecular = vec4(1.0, 1.0, 1.0, 1.0);

    eye = vec3(
        radius * Math.sin(theta) * Math.cos(phi),
        radius * Math.sin(theta) * Math.sin(phi),
        radius * Math.cos(theta)
    );

    var viewMatrix = lookAt(eye, at, up);

    projectionMatrix = ortho(
        left, right, bottom, ytop, near, far
    );

    gl.uniformMatrix4fv(
        projectionMatrixLoc,
        false,
        flatten(projectionMatrix)
    );

    // 조명 설정
    normalMatrix = [
        vec3(viewMatrix[0][0], viewMatrix[0][1], viewMatrix[0][2]),
        vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2]),
        vec3(viewMatrix[2][0], viewMatrix[2][1], viewMatrix[2][2])
    ];

    gl.uniformMatrix3fv(
        normalMatrixLoc,
        false,
        flatten(normalMatrix)
    );

    
    // 노란색 몸체
    setMaterial(yellowAmbient, yellowDiffuse, yellowSpecular);

    // 머리에만 얼굴 텍스처 적용
    gl.uniform1i(useFaceTextureLoc, 1);

    // 머리: 가로로 통통하고 둥근 형태
    drawPart(viewMatrix, 0.0, 0.5, 0.0, 1.05, 0.8, 0.8);

    // 다른 부위에는 얼굴 텍스처 적용하지 않음
    gl.uniform1i(useFaceTextureLoc, 0);

    // 몸통: 머리보다 작고 짧게
    drawPart(viewMatrix, 0.0, -0.5, 0.0, 0.7, 0.4, 0.6);

    // 왼쪽 귀
    drawPart(viewMatrix, -0.2, 1.4, 0.0, 0.2, 0.2, 0.2);

    // 오른쪽 귀
    drawPart(viewMatrix, 0.2, 1.4, 0.0, 0.2, 0.2, 0.2);

    // 왼쪽 팔
    drawPart(viewMatrix, -0.7, -0.5, 0.0, 0.2, 0.2, 0.2);

    // 오른쪽 팔
    drawPart(viewMatrix, 0.7, -0.5, 0.0, 0.2, 0.2, 0.2);

    // 왼쪽 다리
    drawPart(viewMatrix, -0.3, -0.9, 0.0, 0.2, 0.2, 0.2);

    // 오른쪽 다리
    drawPart(viewMatrix, 0.3, -0.9, 0.0, 0.2, 0.2, 0.2);

    // 빨간 코
    setMaterial(redAmbient, redDiffuse, redSpecular);
    //drawPart(viewMatrix, -0.001, 0.5, 0.8, 0.08, 0.08, 0.08);

    // 목에 달린 노란 방울
    // 노란 방울
    setMaterial(bellAmbient, bellDiffuse, bellSpecular);

    // 방울에만 검은 문양 적용
    gl.uniform1i(useBellMarkLoc, 1);
    drawPart(viewMatrix, 0.0, -0.2, 0.8, 0.15, 0.15, 0.15);
    gl.uniform1i(useBellMarkLoc, 0);

    window.requestAnimFrame(render);
}
