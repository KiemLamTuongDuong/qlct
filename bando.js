/* ===================== BẢN ĐỒ – CHỈ XEM (01/01/2027) =====================
   Nạp khi bấm ô 🗺️ (index.html → bdHome). Dùng các hàm chung của index.html: el, show, $, boot, phien, thongBao, msgCard, errMsg, ZIPR, nvdsDocXlsx.
   - Bản đồ nền: gói JSON theo xã trong thư mục bando/ của ứng dụng (xuất bằng QGIS/XuatGoiBanDo.py), tọa độ VN-2000 (mét).
     Service worker lưu gói vào bộ nhớ 'qlct-bando' → mở lại không cần mạng.
   - Tìm điểm / vùng: nhập tay tọa độ (VN-2000 hoặc vĩ độ, kinh độ), tìm lô theo tiểu khu – khoảnh – lô,
     hoặc đọc file Excel (.xlsx), CSV, GeoJSON, KML, KMZ, GPX, SHP (+DBF), MIF (+MID), ZIP. File TAB (MapInfo) là dạng nhị phân – cần lưu thành MIF/SHP.
     Kết quả hiện trên bản đồ kèm lô chứa điểm / các lô trong vùng; lưu trên máy (không gửi lên máy chủ).
   - Điểm kiểm tra biến động rừng (index.html: bdrBanDoDiem / bdrMoDiem): đỏ = chưa kiểm tra, xanh = đã kiểm tra; chạm để mở điểm.
   - KHÔNG còn biên tập, in sơ đồ (bỏ từ bản 2.9). */
(function(){
'use strict';
var BD=window.BD={};
BD.PHIEN='01/01/2027 (e) – chỉ xem';   // hiện ở cuối màn bản đồ – để biết điện thoại đã nhận bản
/* ===== CĂN CHỈNH NHANH (người dùng tự sửa được, rồi tải lại bando.js lên GitHub) =====
   KHUNG_DT  : chiều cao khung bản đồ trên điện thoại = tỷ lệ chiều cao màn hình (0.5 = một nửa)
   KHUNG_MT  : như trên, cho máy tính (màn rộng ≥ 980px)
   KHUNG_TRU : trừ thêm bao nhiêu px (1 mm ≈ 3,8 px; 10 mm ≈ 38 px)
   KHUNG_MEP : khoảng chừa mỗi bên trái/phải để vuốt trang (px)
   CO_DIEM   : hệ số cỡ ghim điểm đã tìm và điểm biến động rừng (1 = cỡ cũ, 2 = gấp đôi) */
var KHUNG_DT=0.5, KHUNG_MT=0.72, KHUNG_TRU=78, KHUNG_MEP=18, CO_DIEM=2;

/* ---------- 1. TỌA ĐỘ: WGS84 ↔ VN-2000 (TM múi 3°, k0 = 0,9999, 7 tham số theo QĐ 05/2007/QĐ-BTNMT) ---------- */
var A=6378137,F=1/298.257223563,E2=F*(2-F),EP2=E2/(1-E2),K0=0.9999,FE=500000;
var HT=[-191.90441429,-39.30318279,-111.45032835],HR=[0.00928836,-0.01975479,0.00427372].map(function(x){return x/3600*Math.PI/180}),HS=0.252906278e-6;
function g2x(la,lo){var s=Math.sin(la),N=A/Math.sqrt(1-E2*s*s);return [N*Math.cos(la)*Math.cos(lo),N*Math.cos(la)*Math.sin(lo),N*(1-E2)*s]}
function x2g(X,Y,Z){var p=Math.hypot(X,Y),lo=Math.atan2(Y,X),la=Math.atan2(Z,p*(1-E2));
  for(var i=0;i<6;i++){var s=Math.sin(la),N=A/Math.sqrt(1-E2*s*s);la=Math.atan2(Z+E2*N*s,p)}return [la,lo]}
/* VN2000 → WGS84: X' = T + (1+s)·R·X  (quy ước vector vị trí, như +towgs84 của PROJ) */
function vn2w(X){var rx=HR[0],ry=HR[1],rz=HR[2],k=1+HS;
  return [HT[0]+k*(X[0]-rz*X[1]+ry*X[2]),HT[1]+k*(rz*X[0]+X[1]-rx*X[2]),HT[2]+k*(-ry*X[0]+rx*X[1]+X[2])]}
function w2vn(X){var rx=HR[0],ry=HR[1],rz=HR[2],k=1+HS,a=(X[0]-HT[0])/k,b=(X[1]-HT[1])/k,c=(X[2]-HT[2])/k;
  return [a+rz*b-ry*c,-rz*a+b+rx*c,ry*a-rx*b+c]}
var M1=1-E2/4-3*E2*E2/64-5*E2*E2*E2/256,M2=3*E2/8+3*E2*E2/32+45*E2*E2*E2/1024,M3=15*E2*E2/256+45*E2*E2*E2/1024,M4=35*E2*E2*E2/3072;
function cungKT(la){return A*(M1*la-M2*Math.sin(2*la)+M3*Math.sin(4*la)-M4*Math.sin(6*la))}
function tmXuoi(la,lo,lo0){
  var s=Math.sin(la),c=Math.cos(la),t=Math.tan(la),N=A/Math.sqrt(1-E2*s*s),T=t*t,C=EP2*c*c,Aa=(lo-lo0)*c;
  var x=K0*N*(Aa+(1-T+C)*Math.pow(Aa,3)/6+(5-18*T+T*T+72*C-58*EP2)*Math.pow(Aa,5)/120);
  var y=K0*(cungKT(la)+N*t*(Aa*Aa/2+(5-T+9*C+4*C*C)*Math.pow(Aa,4)/24+(61-58*T+T*T+600*C-330*EP2)*Math.pow(Aa,6)/720));
  return [x+FE,y];
}
function tmNguoc(E,Nn,lo0){
  var M=Nn/K0,mu=M/(A*M1),e1=(1-Math.sqrt(1-E2))/(1+Math.sqrt(1-E2));
  var la1=mu+(3*e1/2-27*Math.pow(e1,3)/32)*Math.sin(2*mu)+(21*e1*e1/16-55*Math.pow(e1,4)/32)*Math.sin(4*mu)+(151*Math.pow(e1,3)/96)*Math.sin(6*mu)+(1097*Math.pow(e1,4)/512)*Math.sin(8*mu);
  var s=Math.sin(la1),c=Math.cos(la1),t=Math.tan(la1),C1=EP2*c*c,T1=t*t,N1=A/Math.sqrt(1-E2*s*s),R1=A*(1-E2)/Math.pow(1-E2*s*s,1.5),D=(E-FE)/(N1*K0);
  var la=la1-(N1*t/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*EP2)*Math.pow(D,4)/24+(61+90*T1+298*C1+45*T1*T1-252*EP2-3*C1*C1)*Math.pow(D,6)/720);
  var lo=lo0+(D-(1+2*T1+C1)*Math.pow(D,3)/6+(5-2*C1+28*T1-3*C1*C1+8*EP2+24*T1*T1)*Math.pow(D,5)/120)/c;
  return [la,lo];
}
var RAD=Math.PI/180;
/* (vĩ độ, kinh độ WGS84, kinh tuyến trục) → [E (Y), N (X)] VN-2000 */
function w2v(lat,lon,ktt){var g=x2g.apply(null,w2vn(g2x(lat*RAD,lon*RAD)));return tmXuoi(g[0],g[1],ktt*RAD)}
function v2w(E,N,ktt){var g=tmNguoc(E,N,ktt*RAD),X=vn2w(g2x(g[0],g[1])),w=x2g(X[0],X[1],X[2]);return [w[0]/RAD,w[1]/RAD]}
BD.w2v=w2v;BD.v2w=v2w;
function kttChu(k){var d=Math.floor(k+1e-9),m=Math.round((k-d)*60);return d+'°'+(m<10?'0':'')+m+"'"}
function so(v,n){return Number(v).toFixed(n||0).replace(/\B(?=(\d{3})+(?!\d))/g,' ')}
function soVN(v,n){return Number(v).toFixed(n).replace('.',',')}


/* ---------- 2. TRẠNG THÁI (lưu trên máy) ---------- */
var S=null,GOI=null,DS_GOI=null;
var FONT='"Times New Roman","Liberation Serif","Noto Serif",serif';
var TT_TEN={TXG:'Rừng gỗ tự nhiên lá rộng thường xanh giàu',TXB:'Rừng gỗ tự nhiên lá rộng thường xanh trung bình',TXN:'Rừng gỗ tự nhiên lá rộng thường xanh nghèo',
  TXK:'Rừng gỗ tự nhiên lá rộng thường xanh nghèo kiệt',TXP:'Rừng gỗ tự nhiên lá rộng thường xanh phục hồi',HG:'Rừng hỗn giao gỗ – tre nứa',TN:'Rừng tre nứa',
  TG:'Rừng gỗ trồng',TTN:'Rừng tre nứa trồng',DTTS:'Đất đã trồng chưa thành rừng',DTR:'Đất trống',DTK:'Đất khác',TXDP:'Rừng gỗ tự nhiên núi đá phục hồi',TXDK:'Rừng gỗ tự nhiên núi đá nghèo kiệt',
  DT1:'Đất trống (không có cây tái sinh)',DT2:'Đất có cây gỗ tái sinh',MN:'Mặt nước',NN:'Đất nông nghiệp'};
/* nhãn bản đồ nền trên màn hình: tiểu khu, khoảnh, chữ địa hình, nhãn lô */
var BT_XEM={nhanTk:true,nhanKh:true,nhanDh:true,nhanLo:true};
function khoa(){return 'qlct_bd:'+((phien()||{}).email||'')}
/* tim: các điểm/vùng đã tìm [{id, ten, loai:'diem'|'duong'|'vung', ds (VN-2000 theo KTT của gói lúc tìm), nguon, tt:{thuộc tính}, hien}] */
function macDinh(){return {goi:'',goiTen:'',xem:null,xemLo:false,loaiXa:{},loaiBd:'',tim:[],chon:''}}
function nap(){try{S=JSON.parse(localStorage.getItem(khoa())||'null')}catch(e){S=null}
  var d=macDinh();if(!S||typeof S!=='object')S=d;Object.keys(d).forEach(function(k){if(S[k]===undefined)S[k]=d[k]});
  /* bản cũ (có biên tập) lưu lớp đã nhập ở S.lop và phần biên tập ở S.bt, S.chu – bỏ */
  delete S.lop;delete S.chu;delete S.bt;delete S.phien;
  if(!Array.isArray(S.tim))S.tim=[]}
var HEN_LUU=0;
function luu(ngay){clearTimeout(HEN_LUU);var f=function(){try{localStorage.setItem(khoa(),JSON.stringify(S))}catch(e){thongBao('Bộ nhớ máy đầy – chưa lưu được kết quả tìm. Hãy xóa bớt.',5000)}};if(ngay)f();else HEN_LUU=setTimeout(f,400)}
function ktt(){return GOI?GOI.g.ktt:104.75}

/* ---------- 3. GÓI BẢN ĐỒ NỀN ---------- */
function taiJson(url,moi){
  return fetch(url+(moi?(url.indexOf('?')<0?'?':'&')+'moi='+Date.now():''),{cache:moi?'reload':'default'}).then(function(r){
    if(!r.ok)throw new Error(r.status===404?'Chưa có file '+url+' trên máy chủ.':'Lỗi tải '+url+' ('+r.status+')');return r.json()});
}
function taiDs(){return taiJson('bando/ds.json',navigator.onLine).catch(function(e){return taiJson('bando/ds.json',false)}).then(function(d){DS_GOI=(d&&d.goi)||[];return DS_GOI})}
function dec(r,ox,oy){var a=new Float64Array(r.length),x=ox,y=oy;for(var i=0;i<r.length;i+=2){x+=r[i];y+=r[i+1];a[i]=x;a[i+1]=y}return a}
function vong(p,a,dong){p.moveTo(a[0],a[1]);for(var i=2;i<a.length;i+=2)p.lineTo(a[i],a[i+1]);if(dong)p.closePath()}
/* gói → các Path2D gom theo kiểu (vẽ rất nhanh); tọa độ trừ gốc để tránh sai số số thực của canvas */
function giaiMa(g){
  var o={g:g,ox:g.goc[0],oy:g.goc[1],lop:[],lo:[]};
  g.lop.forEach(function(L){
    var m={loai:L.loai,to:{},vien:{},duong:{},diem:[]};
    L.ds.forEach(function(f,i){
      var k=f[0],ky=g.kieu[k]||{};
      if(L.loai==='vung'){
        var rings=[],pt=m.to[k]||(m.to[k]=new Path2D()),vk=JSON.stringify([ky.s,ky.w]),pv=m.vien[vk]||(m.vien[vk]={k:ky,p:new Path2D()});
        f[1].forEach(function(poly){poly.forEach(function(r){var a=dec(r,0,0);rings.push(a);if(ky.f)vong(pt,a,1);if(ky.s)vong(pv.p,a,1)})});
        if(L.lo){var bb=hop(rings);o.lo.push({r:rings,bb:bb,tt:L.tt[i],cot:L.cot||null,tc:L.tc?L.tc[i]:null})}
      }else if(L.loai==='duong'){
        var dk=JSON.stringify([ky.s,ky.w,ky.d]),pd=m.duong[dk]||(m.duong[dk]={k:ky,p:new Path2D()});
        f[1].forEach(function(r){vong(pd.p,dec(r,0,0),0)});
      }else if(L.loai==='chu'){   // lớp chữ (gói phiên bản 2): [kiểu, x, y, nội dung, góc xoay]
        (m.chu||(m.chu=[])).push({k:ky,x:f[1],y:f[2],t:String(f[3]),r:+f[4]||0});
      }else f[1].forEach(function(p){m.diem.push({k:ky,x:p[0],y:p[1]})});
    });
    o.lop.push(m);
  });
  o.tk=[];o.kh=[];
  Object.keys(g.nhan&&g.nhan.tk||{}).forEach(function(k){var p=g.nhan.tk[k];o.tk.push({t:k,x:p[0],y:p[1]})});
  Object.keys(g.nhan&&g.nhan.kh||{}).forEach(function(k){var p=g.nhan.kh[k];o.kh.push({tk:k.split('|')[0],t:k.split('|')[1],x:p[0],y:p[1]})});
  return o;
}
function hop(rings){var b=[1e18,1e18,-1e18,-1e18];rings.forEach(function(a){for(var i=0;i<a.length;i+=2){if(a[i]<b[0])b[0]=a[i];if(a[i]>b[2])b[2]=a[i];if(a[i+1]<b[1])b[1]=a[i+1];if(a[i+1]>b[3])b[3]=a[i+1]}});return b}
function trongVong(x,y,rings){var c=false;rings.forEach(function(a){var n=a.length;for(var i=0,j=n-2;i<n;j=i,i+=2){var yi=a[i+1],yj=a[j+1];
  if((yi>y)!==(yj>y)&&x<(a[j]-a[i])*(y-yi)/(yj-yi)+a[i])c=!c}});return c}
/* lô chứa điểm (tọa độ VN-2000 tuyệt đối) */
function loTai(E,N){if(!GOI)return null;var x=E-GOI.ox,y=N-GOI.oy;
  for(var i=0;i<GOI.lo.length;i++){var l=GOI.lo[i],b=l.bb;if(x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;if(trongVong(x,y,l.r))return l}return null}
/* điểm đặt nhãn lô: giữa đoạn dài nhất của đường quét ngang qua giữa lô */
function diemNhan(l){if(l.dn)return l.dn;var b=l.bb,best=null;
  [0.5,0.35,0.65].forEach(function(f){if(best)return;var y=b[1]+(b[3]-b[1])*f,xs=[];
    l.r.forEach(function(a){var n=a.length;for(var i=0,j=n-2;i<n;j=i,i+=2){var yi=a[i+1],yj=a[j+1];if((yi>y)!==(yj>y))xs.push((a[j]-a[i])*(y-yi)/(yj-yi)+a[i])}});
    xs.sort(function(p,q){return p-q});var w=0;for(var k=0;k+1<xs.length;k+=2)if(xs[k+1]-xs[k]>w){w=xs[k+1]-xs[k];best=[(xs[k]+xs[k+1])/2,y,w]}});
  return l.dn=best||[(b[0]+b[2])/2,(b[1]+b[3])/2,0];
}
function moGoi(ma,moi){
  if(!ma){GOI=null;return Promise.resolve(null)}
  if(GOI&&GOI.g.ma===ma&&!moi)return Promise.resolve(GOI);
  var tt=(DS_GOI||[]).filter(function(x){return x.ma===ma})[0];
  return taiJson('bando/'+ma+'.json',moi).then(function(g){
    /* bản đang lưu trên máy cũ hơn danh sách → tải lại */
    if(!moi&&tt&&tt.ngay&&g.ngay&&g.ngay<tt.ngay&&navigator.onLine)return moGoi(ma,true);
    GOI=giaiMa(g);return GOI});
}

/* ---------- 4. VẼ BẢN ĐỒ ---------- */
/* vp: {x,y,w,h: khung (px canvas), cx,cy: tâm (VN-2000 tuyệt đối), s: px/m}; o: {mm: px/mm giấy, gps, nhanh, bt} */
function veBanDo(ctx,vp,o){
  var mm=o.mm,s=vp.s,bt=o.bt||BT_XEM;
  ctx.save();ctx.beginPath();ctx.rect(vp.x,vp.y,vp.w,vp.h);ctx.clip();
  ctx.fillStyle='#fff';ctx.fillRect(vp.x,vp.y,vp.w,vp.h);
  var X=function(e){return vp.x+vp.w/2+(e-vp.cx)*s},Y=function(n){return vp.y+vp.h/2-(n-vp.cy)*s};
  var N=1000*mm/s;   // mẫu số tỷ lệ trên giấy
  if(GOI){
    ctx.save();ctx.setTransform(s,0,0,-s,X(GOI.ox),Y(GOI.oy));
    GOI.lop.forEach(function(m){
      Object.keys(m.to).forEach(function(k){var ky=GOI.g.kieu[k];if(ky.f){ctx.fillStyle=ky.f;ctx.fill(m.to[k],'evenodd')}});
      Object.keys(m.vien).forEach(function(k){var v=m.vien[k];if(!v.k.s)return;ctx.strokeStyle=v.k.s;ctx.globalAlpha=N>40000?0.5:0.85;ctx.lineWidth=Math.max(v.k.w||0,0.08)*mm/s;ctx.stroke(v.p)});
      ctx.globalAlpha=1;
      Object.keys(m.duong).forEach(function(k){var v=m.duong[k];ctx.strokeStyle=v.k.s||'#000';ctx.lineWidth=Math.max(v.k.w||0,0.1)*mm/s;
        ctx.setLineDash(Array.isArray(v.k.d)?v.k.d.map(function(x){return Math.max(x,0.1)*mm/s}):v.k.d?[1.5*mm/s,0.8*mm/s]:[]);ctx.stroke(v.p)});
      ctx.setLineDash([]);
    });
    ctx.restore();
    GOI.lop.forEach(function(m){m.diem.forEach(function(d){ctx.fillStyle=d.k.f||'#000';ctx.beginPath();ctx.arc(X(d.x+GOI.ox),Y(d.y+GOI.oy),Math.max(0.6,(d.k.r||2)/2)*mm,0,7);ctx.fill()})});
    if(!o.nhanh)veNhanNen(ctx,X,Y,mm,N,bt,vp);
    if(!o.nhanh)veChuNen(ctx,X,Y,mm,N,bt,vp);
  }
  if(o.tim)o.tim(ctx,X,Y);   // điểm / vùng đã tìm
  if(o.sang&&GOI){ctx.save();ctx.beginPath();o.sang.r.forEach(function(a){for(var i=0;i<a.length;i+=2)ctx[i?'lineTo':'moveTo'](X(a[i]+GOI.ox),Y(a[i+1]+GOI.oy));ctx.closePath()});
    ctx.fillStyle='rgba(255,230,0,.25)';ctx.fill('evenodd');ctx.lineJoin='round';ctx.strokeStyle='#fff';ctx.lineWidth=5*(o.dpr||1);ctx.stroke();ctx.strokeStyle='#e00000';ctx.lineWidth=2.5*(o.dpr||1);ctx.stroke();ctx.restore()}
  if(o.gps&&GPS.e){var gx=X(GPS.e),gy=Y(GPS.n);ctx.fillStyle='rgba(30,120,255,.15)';ctx.beginPath();ctx.arc(gx,gy,Math.max(GPS.acc*s,0),0,7);ctx.fill();
    ctx.fillStyle='#1e78ff';ctx.strokeStyle='#fff';ctx.lineWidth=2.5*o.dpr;ctx.beginPath();ctx.arc(gx,gy,7*o.dpr,0,7);ctx.fill();ctx.stroke()}
  if(o.cham){var cx=X(o.cham.e),cy=Y(o.cham.n),r=9*o.dpr;ctx.strokeStyle='#d00';ctx.lineWidth=2*o.dpr;ctx.beginPath();
    ctx.moveTo(cx-r,cy);ctx.lineTo(cx+r,cy);ctx.moveTo(cx,cy-r);ctx.lineTo(cx,cy+r);ctx.stroke()}
  ctx.restore();
}
function vongTron(ctx,x,y,r,mauVien,lw,chu,co,mauChu){ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.strokeStyle=mauVien;ctx.lineWidth=lw;ctx.stroke();
  ctx.fillStyle=mauChu||mauVien;ctx.font=co+'px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(chu,x,y+co*0.05)}
function veNhanNen(ctx,X,Y,mm,N,bt,vp){
  var f=bt.f||1,mf=mm*f,ox=GOI.ox,oy=GOI.oy,trong=function(x,y){return x>vp.x-50&&x<vp.x+vp.w+50&&y>vp.y-50&&y<vp.y+vp.h+50};
  if(bt.nhanLo&&N<=25000){
    ctx.textAlign='center';ctx.fillStyle='#000';
    GOI.lo.forEach(function(l){var b=l.bb,w=(b[2]-b[0])*1000/N,h=(b[3]-b[1])*1000/N;if(w<9*f||h<6*f)return;   // lô quá nhỏ trên giấy
      var p=diemNhan(l);if(p[2]*1000/N<9*f)return;var x=X(p[0]+ox),y=Y(p[1]+oy);if(!trong(x,y))return;
      var tt=l.tt,t1=(tt[2]||'')+(tt[3]?' - '+tt[3]:''),t2=tt[4]!=null?soVN(tt[4],2)+' ha':'',co=1.9*mf;
      ctx.font=co+'px '+FONT;var w1=Math.max(ctx.measureText(t1).width,ctx.measureText(t2).width);
      ctx.textBaseline='bottom';ctx.fillText(t1,x,y-0.25*mf);ctx.textBaseline='top';ctx.fillText(t2,x,y+0.25*mf);
      ctx.strokeStyle='#000';ctx.lineWidth=0.12*mm;ctx.beginPath();ctx.moveTo(x-w1/2,y);ctx.lineTo(x+w1/2,y);ctx.stroke()});
  }
  if(GOI.g.soHieu)return;   // gói có lớp chữ số hiệu riêng (vẽ trong veChuNen)
  if(bt.nhanKh&&N<=60000)GOI.kh.forEach(function(k){var x=X(k.x+ox),y=Y(k.y+oy);if(trong(x,y))vongTron(ctx,x,y,2.6*mf,'#000',0.2*mm,k.t,2.8*mf)});
  if(bt.nhanTk)GOI.tk.forEach(function(k){var x=X(k.x+ox),y=Y(k.y+oy);if(trong(x,y))vongTron(ctx,x,y,4.4*mf,'#1428d0',0.3*mm,k.t,3.6*mf)});
}
/* lớp chữ của bản đồ nền (tên sông suối, núi, độ cao đồng mức, số hiệu tiểu khu/khoảnh, tên xã…) – cỡ chữ theo mm trên giấy như nhãn QGIS */
function veChuNen(ctx,X,Y,mm,N,bt,vp){
  var ox=GOI.ox,oy=GOI.oy,m=60;mm=mm*(bt.f||1);   // cỡ chữ theo hệ số phóng (bt.f)
  GOI.lop.forEach(function(L){(L.chu||[]).forEach(function(c){
    var k=c.k,nh=k.nhom;
    if(nh==='tk'){if(!bt.nhanTk)return}
    else if(nh==='kh'){if(!bt.nhanKh||N>60000)return}
    else if(bt.nhanDh===false||N>60000)return;
    var x=X(c.x+ox),y=Y(c.y+oy);if(x<vp.x-m||x>vp.x+vp.w+m||y<vp.y-m||y>vp.y+vp.h+m)return;
    var co=(k.co||3)*mm;
    ctx.save();ctx.translate(x,y);if(c.r)ctx.rotate(c.r*Math.PI/180);
    if(k.vong){var v=k.vong;ctx.beginPath();ctx.arc(0,0,v.r*mm,0,7);if(v.f){ctx.fillStyle=v.f;ctx.fill()}if(v.s){ctx.strokeStyle=v.s;ctx.lineWidth=Math.max(v.w||0.2,0.1)*mm;ctx.stroke()}}
    ctx.font=(k.nghieng?'italic ':'')+(k.dam?'bold ':'')+co+'px "'+(k.font||'Arial')+'",'+(/times/i.test(k.font||'')?FONT:'Arial,sans-serif');
    ctx.textAlign='center';ctx.textBaseline='middle';
    var dong=c.t.split('\n'),h=co*1.15;
    dong.forEach(function(t,i){var yy=(i-(dong.length-1)/2)*h+co*0.05;
      if(k.vien){ctx.lineWidth=k.vien*2*mm;ctx.strokeStyle='#fff';ctx.lineJoin='round';ctx.strokeText(t,0,yy)}
      ctx.fillStyle=k.mau||'#000';ctx.fillText(t,0,yy)});
    ctx.restore();
  })});
}

function hex2rgba(h,a){var n=parseInt(h.slice(1),16);return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a+')'}

/* ---------- 5. ĐỌC FILE (GPX, KML, KMZ, GeoJSON, SHP, MIF) – dùng cho tìm điểm / vùng ---------- */
var TCVN3={161:'Ă',162:'Â',163:'Ê',164:'Ô',165:'Ơ',166:'Ư',167:'Đ',168:'ă',169:'â',170:'ê',171:'ô',172:'ơ',173:'ư',174:'đ',181:'à',182:'ả',183:'ã',184:'á',185:'ạ',187:'ằ',188:'ẳ',189:'ẵ',190:'ắ',198:'ặ',
  199:'ầ',200:'ẩ',201:'ẫ',202:'ấ',203:'ậ',204:'è',206:'ẻ',207:'ẽ',208:'é',209:'ẹ',210:'ề',211:'ể',212:'ễ',213:'ế',214:'ệ',215:'ì',216:'ỉ',220:'ĩ',221:'í',222:'ị',223:'ò',225:'ỏ',226:'õ',227:'ó',228:'ọ',
  229:'ồ',230:'ổ',231:'ỗ',232:'ố',233:'ộ',234:'ờ',235:'ở',236:'ỡ',237:'ớ',238:'ợ',239:'ù',241:'ủ',242:'ũ',243:'ú',244:'ụ',245:'ừ',246:'ử',247:'ữ',248:'ứ',249:'ự',250:'ỳ',251:'ỷ',252:'ỹ',253:'ý',254:'ỵ'};
/* chữ TCVN3 (.VnTime) bị đọc thành ký tự Latin-1 → Unicode (chỉ khi chuỗi không có ký tự Unicode tiếng Việt) */
function doiTCVN3(s){s=String(s==null?'':s);if(/[^\x00-\xff]/.test(s)||!(/[\xa1-\xbf\xc4-\xc7\xcb\xce-\xd1\xd6-\xd8\xdb\xdc\xde\xdf\xe4-\xe7\xeb\xee-\xf1\xf6-\xf8\xfb\xfc\xfe]/.test(s)||/[a-z][\xc0-\xdd]/.test(s)))return s.trim();   // chữ Việt Unicode thường (à, ã, ê…) giữ nguyên
  return s.replace(/[\xa1-\xfe]/g,function(c){return TCVN3[c.charCodeAt(0)]||c}).trim()}
BD.doiTCVN3=doiTCVN3;
function ngayTu(s){if(!s)return null;var m=String(s).match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);if(m)return m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2);
  m=String(s).match(/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})/);return m?m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2):null}
/* đọc file → [{ten, loai:'duong'|'vung'|'diem', ds (tọa độ VN-2000 tuyệt đối), ngay:[min,max]}] */
function docFile(file,dbf){
  var ten=file.name.toLowerCase();
  if(/\.shp$/.test(ten))return Promise.all([file.arrayBuffer(),dbf?dbf.arrayBuffer():null]).then(function(b){return docShp(b[0],b[1],file.name)});
  if(/\.kmz$/.test(ten))return file.arrayBuffer().then(function(b){return ZIPR.doc2(b)}).then(function(fs){
    var k=fs.filter(function(f){return /\.kml$/i.test(f.n)})[0];if(!k)throw new Error('Trong file KMZ không có KML.');return docKml(ZIPR.txt(k))});
  return file.text().then(function(t){
    if(/\.gpx$/.test(ten))return docGpx(t);
    if(/\.kml$/.test(ten))return docKml(t);
    if(/\.(geo)?json$/.test(ten))return docGeoJson(t);
    if(/\.mif$/.test(ten))return docMif(t,null);
    if(/<gpx/i.test(t))return docGpx(t);if(/<kml/i.test(t))return docKml(t);if(/^\s*\{/.test(t))return docGeoJson(t);
    throw new Error('Chưa đọc được loại file '+file.name+'. Dùng Excel (.xlsx), CSV, GeoJSON, KML, KMZ, GPX, SHP (chọn cùng file .dbf), MIF (chọn cùng file .mid) hoặc ZIP chứa các file đó.');
  });
}
function xmlDoc(t){var d=new DOMParser().parseFromString(t,'application/xml');if(d.getElementsByTagName('parsererror').length)throw new Error('File hỏng (XML không hợp lệ).');return d}
function con(e,ten){var a=[],c=e.getElementsByTagName('*');for(var i=0;i<c.length;i++)if(c[i].localName===ten)a.push(c[i]);return a}
function con1(e,ten){for(var c=e.firstElementChild;c;c=c.nextElementSibling)if(c.localName===ten)return c;return null}
function chuCon(e,ten){var c=con1(e,ten);return c?c.textContent.trim():''}
function vnTuLL(lat,lon){var p=w2v(lat,lon,ktt());return [Math.round(p[0]*10)/10,Math.round(p[1]*10)/10]}
function docGpx(t){
  var d=xmlDoc(t),out=[];
  var ext=function(e){var x=con1(e,'extensions'),o={};if(x){var a=x.getElementsByTagName('*');for(var i=0;i<a.length;i++)if(!a[i].firstElementChild)o[a[i].localName]=a[i].textContent.trim()}return o};
  con(d,'trk').concat(con(d,'rte')).forEach(function(tr,i){
    var ex=ext(tr),ten=doiTCVN3(chuCon(tr,'name')||ex.a4TenDuong||ex.name||''),ngay=[],ds=[];
    var segs=con(tr,'trkseg');if(!segs.length)segs=[tr];
    segs.forEach(function(sg){var a=[];con(sg,sg===tr?'rtept':'trkpt').forEach(function(p){var la=+p.getAttribute('lat'),lo=+p.getAttribute('lon');if(isNaN(la)||isNaN(lo))return;
      var v=vnTuLL(la,lo);a.push(v[0],v[1]);var tm=chuCon(p,'time');if(tm)ngay.push(ngayTu(tm))});if(a.length>=4)ds.push(a)});
    var nk=ngayTu(ex.a2KhoiTao||ex.c3ThoiGianCapNhat||'');if(nk)ngay.push(nk);
    if(ds.length)out.push({ten:ten||('Đường '+(i+1)),loai:'duong',ds:ds,ngay:khoangNgay(ngay)});
  });
  var wp=con(d,'wpt');
  if(wp.length){var ds=[];wp.forEach(function(p){ds.push(vnTuLL(+p.getAttribute('lat'),+p.getAttribute('lon')))});out.push({ten:'Các điểm ('+wp.length+')',loai:'diem',ds:ds,ngay:khoangNgay(wp.map(function(p){return ngayTu(chuCon(p,'time'))}))})}
  return out;
}
function khoangNgay(a){a=a.filter(Boolean).sort();return a.length?[a[0],a[a.length-1]]:null}
function docKml(t){
  var d=xmlDoc(t),out=[];
  var toaDo=function(s){var a=[];String(s).trim().split(/\s+/).forEach(function(c){var p=c.split(',');if(p.length>=2&&!isNaN(+p[0])&&!isNaN(+p[1])){var v=vnTuLL(+p[1],+p[0]);a.push(v[0],v[1])}});return a};
  con(d,'Placemark').forEach(function(pm,i){
    var ten=doiTCVN3(chuCon(pm,'name')),dl={};
    con(pm,'SimpleData').forEach(function(s){dl[s.getAttribute('name')]=s.textContent.trim()});
    con(pm,'Data').forEach(function(s){dl[s.getAttribute('name')]=chuCon(s,'value')});
    if(!ten)ten=doiTCVN3(dl.a4TenDuong||dl.name||dl.Name||dl.TEN||'');
    var ngay=[];con(pm,'when').forEach(function(w){ngay.push(ngayTu(w.textContent))});var nk=ngayTu(dl.a2KhoiTao||'');if(nk)ngay.push(nk);
    var duong=[],vung=[],diem=[];
    con(pm,'LineString').forEach(function(l){var a=toaDo(chuCon(l,'coordinates'));if(a.length>=4)duong.push(a)});
    con(pm,'Track').forEach(function(tr){var a=[];con(tr,'coord').forEach(function(c){var p=c.textContent.trim().split(/\s+/);var v=vnTuLL(+p[1],+p[0]);a.push(v[0],v[1])});if(a.length>=4)duong.push(a)});
    con(pm,'Polygon').forEach(function(pg){var rs=[];con(pg,'LinearRing').forEach(function(r){var a=toaDo(chuCon(r,'coordinates'));if(a.length>=6)rs.push(a)});if(rs.length)vung.push(rs)});
    con(pm,'Point').forEach(function(p){var a=toaDo(chuCon(p,'coordinates'));if(a.length)diem.push(a)});
    ten=ten||('Đối tượng '+(i+1));var nn=khoangNgay(ngay);
    if(duong.length)out.push({ten:ten,loai:'duong',ds:duong,ngay:nn});
    if(vung.length)out.push({ten:ten,loai:'vung',ds:vung,ngay:nn});
    if(diem.length)out.push({ten:ten,loai:'diem',ds:diem,ngay:nn});
  });
  return out;
}
/* GeoJSON: kinh/vĩ độ (WGS84) hoặc mét VN-2000 (xuất thẳng từ QGIS) – tự nhận theo độ lớn tọa độ */
function docGeoJson(t){
  var j=JSON.parse(t),fs=j.type==='FeatureCollection'?j.features:j.type==='Feature'?[j]:[{type:'Feature',geometry:j,properties:{}}],out=[];
  var laMet=null;
  var d=function(c){if(laMet===null)laMet=Math.abs(c[0])>360||Math.abs(c[1])>360;return laMet?[Math.round(c[0]*10)/10,Math.round(c[1]*10)/10]:vnTuLL(c[1],c[0])};
  var phang=function(r){var a=[];r.forEach(function(c){var v=d(c);a.push(v[0],v[1])});return a};
  fs.forEach(function(f,i){
    var g=f.geometry;if(!g)return;var p=f.properties||{},o0=out.length,ten=doiTCVN3(p.name||p.ten||p.Name||p.TEN||p.a4TenDuong||(p.lo!=null?('Lô '+p.lo+(p.khoanh!=null?', khoảnh '+p.khoanh:'')+(p.TK!=null?', TK '+p.TK:'')):'')||('Đối tượng '+(i+1)));
    var nn=khoangNgay([ngayTu(p.time||p.ngay||p.date||p.a2KhoiTao||'')]);
    var gs=g.type==='GeometryCollection'?g.geometries:[g];
    gs.forEach(function(g){var c=g.coordinates;
      if(g.type==='LineString')out.push({ten:ten,loai:'duong',ds:[phang(c)],ngay:nn});
      else if(g.type==='MultiLineString')out.push({ten:ten,loai:'duong',ds:c.map(phang),ngay:nn});
      else if(g.type==='Polygon')out.push({ten:ten,loai:'vung',ds:[c.map(phang)],ngay:nn});
      else if(g.type==='MultiPolygon')out.push({ten:ten,loai:'vung',ds:c.map(function(pg){return pg.map(phang)}),ngay:nn});
      else if(g.type==='Point')out.push({ten:ten,loai:'diem',ds:[d(c)],ngay:nn});
      else if(g.type==='MultiPoint')out.push({ten:ten,loai:'diem',ds:c.map(d),ngay:nn});
    });
    for(var z=o0;z<out.length;z++)out[z].tt=ttGon(p);
  });
  return out;
}
/* Shapefile: .shp (hình) + .dbf (thuộc tính, không bắt buộc). Tọa độ độ (WGS84) hoặc mét VN-2000 – tự nhận theo độ lớn */
function docDbf(buf){
  if(!buf)return [];var v=new DataView(buf),u=new Uint8Array(buf),n=v.getUint32(4,true),hl=v.getUint16(8,true),rl=v.getUint16(10,true),f=[],p=32,o=1;
  while(p+32<=hl&&u[p]!==0x0D){var nm='';for(var i=0;i<11&&u[p+i];i++)nm+=String.fromCharCode(u[p+i]);f.push({n:nm,t:String.fromCharCode(u[p+11]),l:u[p+16],o:o});o+=u[p+16];p+=32}
  var utf=new TextDecoder('utf-8',{fatal:true}),lat=new TextDecoder('latin1'),out=[];
  for(var r=0;r<n;r++){var b=hl+r*rl,x={};if(b+rl>u.length)break;
    f.forEach(function(fd){var a=u.subarray(b+fd.o,b+fd.o+fd.l),s;try{s=utf.decode(a)}catch(e){s=lat.decode(a)}x[fd.n]=doiTCVN3(s.replace(/\0/g,''))});out.push(x)}
  return out;
}
function docShp(buf,dbfBuf,tenFile){
  var v=new DataView(buf),ds=docDbf(dbfBuf),out=[],p=100,i=0,laMet=null;
  var d=function(x,y){if(laMet===null)laMet=Math.abs(x)>360||Math.abs(y)>360;return laMet?[Math.round(x*10)/10,Math.round(y*10)/10]:vnTuLL(y,x)};
  var tenTu=function(a){if(!a)return '';var ks=Object.keys(a),k=ks.filter(function(k){return /^(a4TenDuong|TenDuong|ten|name|TEN|NAME|c1TenDoiTuong)$/i.test(k)&&a[k]})[0];
    return k?a[k]:''};
  while(p+12<=buf.byteLength){
    var len=v.getInt32(p+4,false)*2,c=p+8,t=v.getInt32(c,true),a=ds[i]||null,ten=tenTu(a)||((tenFile||'Đối tượng').replace(/\.shp$/i,'')+' '+(i+1));
    var ng=a?khoangNgay([ngayTu(a.a2KhoiTao||a.a3CapNhat||a.c3ThoiGian||a.ngay||a.NGAY||'')]):null;
    if(t===1||t===11||t===21)out.push({ten:ten,loai:'diem',ds:[d(v.getFloat64(c+4,true),v.getFloat64(c+12,true))],ngay:ng});
    else if(t===3||t===13||t===23||t===5||t===15||t===25){
      var np=v.getInt32(c+36,true),nn=v.getInt32(c+40,true),pp=c+44,pt=pp+4*np,parts=[];
      for(var k=0;k<np;k++){var s0=v.getInt32(pp+4*k,true),s1=k+1<np?v.getInt32(pp+4*k+4,true):nn,arr=[];
        for(var j=s0;j<s1;j++){var q=d(v.getFloat64(pt+16*j,true),v.getFloat64(pt+16*j+8,true));arr.push(q[0],q[1])}
        if(arr.length>=4)parts.push(arr)}
      if(parts.length)out.push(t%10===3?{ten:ten,loai:'duong',ds:parts,ngay:ng}:{ten:ten,loai:'vung',ds:[parts],ngay:ng});
    }
    if(a&&out.length&&out[out.length-1]._i===undefined){out[out.length-1]._i=i;out[out.length-1].tt=ttGon(a)}
    p=c+len;i++;
  }
  return out;
}
/* MapInfo MIF (+ MID: thuộc tính, cùng thứ tự đối tượng): CoordSys Earth Projection 1 = kinh/vĩ độ; các hệ chiếu khác coi là mét VN-2000 */
function docMif(t,mid){
  var L=t.split(/\r?\n/),i=0,out=[],ll=/CoordSys\s+Earth\s+Projection\s+1\s*,/i.test(t),n=0;
  var d=function(x,y){return ll?vnTuLL(+y,+x):[+x,+y]};
  /* cột thuộc tính (Columns n) và dấu phân cách (Delimiter) */
  var cot=[],ph=',',mc=t.match(/^\s*Delimiter\s+"(.)"/im);if(mc)ph=mc[1];
  for(var a0=0;a0<L.length;a0++){var mm=L[a0].match(/^\s*Columns\s+(\d+)/i);if(mm){for(var q=1;q<=+mm[1];q++)cot.push(doiTCVN3((L[a0+q]||'').trim().split(/\s+/)[0]));break}}
  var dongMid=mid?mid.split(/\r?\n/).filter(function(s){return s.trim()!==''}).map(function(s){return tachMid(s,ph)}):[];
  while(i<L.length&&!/^\s*Data\s*$/i.test(L[i]))i++;i++;
  var doc=function(k){var a=[];for(var j=0;j<k&&i<L.length;j++,i++){var p=L[i].trim().split(/\s+/);var v=d(p[0],p[1]);a.push(v[0],v[1])}return a};
  var them=function(o){var r=dongMid[n-1],tt=null;
    if(r){tt={};cot.forEach(function(c,j){tt[c]=doiTCVN3(r[j]==null?'':r[j])});var tn=cot.filter(function(c){return /^(ten|name|ten_?doi|so_?hieu|tenlo|lo)$/i.test(c)&&tt[c]})[0];if(tn)o.ten=tt[tn];o.tt=ttGon(tt)}
    out.push(o)};
  while(i<L.length){var s=L[i].trim(),m;i++;
    if(/^none$/i.test(s)){n++;continue}
    if((m=s.match(/^Pline(\s+Multiple\s+(\d+))?(\s+(\d+))?/i))){n++;var ds=[];
      if(m[2]){for(var k=0;k<+m[2];k++){var c=+L[i].trim();i++;ds.push(doc(c))}}else{var c2=m[4]?+m[4]:+L[i++].trim();ds.push(doc(c2))}
      them({ten:'Đường '+n,loai:'duong',ds:ds,ngay:null})}
    else if((m=s.match(/^Region\s+(\d+)/i))){n++;var rs=[];for(var r=0;r<+m[1];r++){var c3=+L[i].trim();i++;rs.push(doc(c3))}them({ten:'Vùng '+n,loai:'vung',ds:[rs],ngay:null})}
    else if((m=s.match(/^Line\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)/i))){n++;var a=d(m[1],m[2]),b=d(m[3],m[4]);them({ten:'Đường '+n,loai:'duong',ds:[[a[0],a[1],b[0],b[1]]],ngay:null})}
    else if((m=s.match(/^Point\s+(\S+)\s+(\S+)/i))){n++;them({ten:'Điểm '+n,loai:'diem',ds:[d(m[1],m[2])],ngay:null})}
    else if((m=s.match(/^(Text|Arc|Ellipse|Rect|RoundRect|Multipoint|Collection)\b/i))){n++}
  }
  return out;
}
function tachMid(s,ph){var a=[],cur='',q=false;for(var i=0;i<s.length;i++){var ch=s[i];if(q){if(ch==='"'){if(s[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
  else if(ch==='"')q=true;else if(ch===ph){a.push(cur);cur=''}else cur+=ch}a.push(cur);return a}
/* thuộc tính: bỏ ô trống, giữ tối đa 20 cột, chuỗi tối đa 120 ký tự (để lưu trên máy gọn) */
function ttGon(p){var o={},n=0;if(!p||typeof p!=='object')return null;Object.keys(p).forEach(function(k){var v=p[k];if(n>=20||v==null||v===''||typeof v==='object')return;o[k]=String(v).slice(0,120);n++});return n?o:null}
/* làm gọn đường (Douglas–Peucker, sai số 0,5 m) để tiết kiệm bộ nhớ máy */
function gon(a,tol){if(a.length<=6)return a;var n=a.length/2,giu=new Uint8Array(n),st=[[0,n-1]];giu[0]=giu[n-1]=1;
  while(st.length){var q=st.pop(),i0=q[0],i1=q[1],x0=a[2*i0],y0=a[2*i0+1],dx=a[2*i1]-x0,dy=a[2*i1+1]-y0,l2=dx*dx+dy*dy,mx=-1,mi=-1;
    for(var i=i0+1;i<i1;i++){var px=a[2*i]-x0,py=a[2*i+1]-y0,t=l2?Math.max(0,Math.min(1,(px*dx+py*dy)/l2)):0,ex=px-t*dx,ey=py-t*dy,dd=ex*ex+ey*ey;if(dd>mx){mx=dd;mi=i}}
    if(mx>tol*tol){giu[mi]=1;st.push([i0,mi],[mi,i1])}}
  var o=[];for(var k=0;k<n;k++)if(giu[k])o.push(a[2*k],a[2*k+1]);return o}
function dienTich(rings){var s=0;rings.forEach(function(a,ri){var t=0;for(var i=0,n=a.length;i<n;i+=2){var j=(i+2)%n;t+=a[i]*a[j+1]-a[j]*a[i+1]}s+=ri?-Math.abs(t)/2:Math.abs(t)/2});return s}
function doDai(a){var s=0;for(var i=2;i<a.length;i+=2)s+=Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1]);return s}
function hopLop(ds){var b=[1e18,1e18,-1e18,-1e18],add=function(a){for(var i=0;i<a.length;i+=2){b[0]=Math.min(b[0],a[i]);b[1]=Math.min(b[1],a[i+1]);b[2]=Math.max(b[2],a[i]);b[3]=Math.max(b[3],a[i+1])}};
  ds.forEach(function(L){if(L.hien===false)return;if(L.loai==='duong')L.ds.forEach(add);else if(L.loai==='vung')L.ds.forEach(function(p){p.forEach(add)});else L.ds.forEach(add)});
  return b[0]<1e17?b:null}


/* ---------- 6. GPS ---------- */
var GPS={},GPS_ID=null,GPS_NGHE=[];
/* Nhiều màn hình cùng nghe GPS: cb trả false thì thôi nghe; không còn ai nghe thì tắt GPS.
   - maximumAge 0: luôn lấy vị trí mới, không dùng vị trí cũ trong bộ nhớ.
   - Bỏ qua điểm kém hơn hẳn điểm vừa có (<15 giây): thường là vị trí ước tính từ trạm điện thoại/Wi-Fi chen vào. */
function batGps(cb){
  if(cb)GPS_NGHE.push(cb);
  if(!navigator.geolocation){GPS.loi='Máy không hỗ trợ định vị.';baoGps();return}
  if(GPS_ID!==null)return;
  GPS_ID=navigator.geolocation.watchPosition(function(p){
    var c=p.coords,acc=c.accuracy||9999,now=Date.now();
    if(GPS.e&&now-GPS.t<15000&&acc>Math.max(30,GPS.acc*3))return;
    var v=w2v(c.latitude,c.longitude,ktt());
    GPS={e:v[0],n:v[1],lat:c.latitude,lon:c.longitude,acc:acc,h:c.altitude,t:now,tot:Math.min(acc,GPS.tot||9999),dau:GPS.dau||now};
    baoGps();
  },function(e){GPS.loi=e.code===1?'Chưa cho phép ứng dụng dùng vị trí (bấm biểu tượng ổ khóa cạnh địa chỉ → Vị trí → Cho phép).':'Chưa bắt được GPS ('+e.message+'). Ra chỗ thoáng, chờ thêm.';baoGps()},
  {enableHighAccuracy:true,maximumAge:0,timeout:60000});
}
function baoGps(){GPS_NGHE=GPS_NGHE.filter(function(f){try{return f(GPS)!==false}catch(e){return false}});if(!GPS_NGHE.length)tatGps()}
function tatGps(){GPS_NGHE=[];if(GPS_ID!==null){navigator.geolocation.clearWatch(GPS_ID);GPS_ID=null}GPS={}}
var HD_GPS='Cách để GPS chính xác hơn:\n\n'+
  '1. Cho Chrome dùng vị trí CHÍNH XÁC (quan trọng nhất): Cài đặt điện thoại → Ứng dụng → Chrome → Quyền → Vị trí → "Cho phép khi dùng ứng dụng" và BẬT "Dùng vị trí chính xác". Nếu chỉ cho vị trí gần đúng, sai số 1–3 km.\n\n'+
  '2. Bật độ chính xác của Google: Cài đặt → Vị trí → Dịch vụ vị trí → "Độ chính xác vị trí của Google" → Bật.\n\n'+
  '3. Mở bản đồ ở chỗ thoáng (đầu đồi, khoảng trống) và chờ 1–2 phút cho máy bắt đủ vệ tinh trước khi vào rừng. Dưới tán rừng dày, khe suối sâu sai số thường 10–30 m.\n\n'+
  '4. Cần tọa độ một điểm (vị trí vi phạm…): đứng yên, bấm "🎯 Đo điểm" và chờ 30–60 giây – ứng dụng lấy trung bình nhiều lần đo.\n\n'+
  'Ứng dụng web dùng chung GPS của điện thoại như vTools, nên lúc mới mở sẽ kém hơn vTools đang chạy liên tục; chờ một lúc sẽ tốt dần.';
/* Đo một điểm: đứng yên, lấy trung bình có trọng số (1/sai số²) các lần đo tốt trong khoảng thời gian chờ */
function doDiem(xong){
  var ds=[],t0=Date.now(),dung=false,kq=null;
  var tt=el('div',{style:'font-size:18px;margin:8px 0'}),ct=el('div',{class:'hint'}),nut=el('button',{class:'p',text:'✔ Dùng điểm này'});nut.disabled=true;
  var ov=el('div',{class:'xlov'},[el('div',{class:'xlbox'},[el('div',{class:'gt',text:'🎯 Đo tọa độ điểm'}),
    el('div',{class:'hint',text:'Đứng yên tại điểm cần đo, để điện thoại thoáng trời. Chờ 30–60 giây cho số lần đo tăng và sai số giảm, rồi bấm "Dùng điểm này".'}),
    tt,ct,nut,el('div',{style:'height:8px'}),el('button',{class:'s',text:'Hủy',onclick:function(){dung=true;ov.remove()}})])]);
  document.body.appendChild(ov);
  var tinh=function(){
    if(!ds.length){tt.textContent=GPS.loi||'Đang chờ GPS…';return}
    var tot=Math.min.apply(null,ds.map(function(d){return d.acc})),gh=Math.max(15,tot*2),dung2=ds.filter(function(d){return d.acc<=gh});
    var sw=0,se=0,sn=0;dung2.forEach(function(d){var w=1/(d.acc*d.acc);sw+=w;se+=d.e*w;sn+=d.n*w});
    var e=se/sw,n=sn/sw,ss=Math.max(2,1/Math.sqrt(sw));
    kq={e:e,n:n,acc:ss,so:dung2.length};
    tt.innerHTML='';tt.appendChild(el('b',{text:'X = '+so(n,1)+'   Y = '+so(e,1)}));
    ct.textContent='Đã đo '+ds.length+' lần ('+Math.round((Date.now()-t0)/1000)+' giây), dùng '+dung2.length+' lần tốt · sai số lần đo tốt nhất ±'+Math.round(tot)+' m · ước tính điểm trung bình ±'+Math.round(ss)+' m';
    nut.disabled=false;
  };
  nut.onclick=function(){dung=true;ov.remove();if(kq)xong(kq)};
  batGps(function(g){if(dung||!document.body.contains(ov))return false;
    if(g.e&&g.t>=t0&&!ds.some(function(d){return d.t===g.t}))ds.push({e:g.e,n:g.n,acc:g.acc,t:g.t});tinh()});
  tinh();
}

/* ---------- 7. CỬ CHỈ: kéo, chụm 2 ngón, lăn chuột, chạm ---------- */
function cuChi(cv,cb){
  var pts={},g=null,dpr=function(){return cv.width/cv.getBoundingClientRect().width};
  var vt=function(e){var r=cv.getBoundingClientRect(),k=dpr();return [(e.clientX-r.left)*k,(e.clientY-r.top)*k]};
  var tt=function(){var ks=Object.keys(pts),a=pts[ks[0]],b=pts[ks[1]]||a;return {m:[(a[0]+b[0])/2,(a[1]+b[1])/2],d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,n:ks.length}};
  cv.addEventListener('pointerdown',function(e){var p=vt(e);if(cb.cho&&!cb.cho(p[0],p[1]))return;cv.setPointerCapture(e.pointerId);pts[e.pointerId]=p;
    var t=tt();g={m0:t.m,d0:t.d,n:t.n,t0:Date.now(),di:0,p0:p};if(cb.bd)g.ctx=cb.bd(t.m[0],t.m[1])});
  cv.addEventListener('pointermove',function(e){if(!g||!pts[e.pointerId])return;pts[e.pointerId]=vt(e);var t=tt();
    if(t.n!==g.n){g.n=t.n;g.m0=t.m;g.d0=t.d;if(cb.bd)g.ctx=cb.bd(t.m[0],t.m[1]);return}
    g.di=Math.max(g.di,Math.hypot(t.m[0]-g.m0[0],t.m[1]-g.m0[1]));cb.keo(g.ctx,t.m[0]-g.m0[0],t.m[1]-g.m0[1],t.d/g.d0,g.m0)});
  var het=function(e){if(!pts[e.pointerId])return;delete pts[e.pointerId];if(Object.keys(pts).length){var t=tt();g.n=t.n;g.m0=t.m;g.d0=t.d;if(cb.bd)g.ctx=cb.bd(t.m[0],t.m[1]);return}
    if(g&&g.di<8*dpr()&&Date.now()-g.t0<500&&cb.cham)cb.cham(g.p0[0],g.p0[1]);g=null;cb.xong&&cb.xong()};
  cv.addEventListener('pointerup',het);cv.addEventListener('pointercancel',het);
  cv.addEventListener('wheel',function(e){e.preventDefault();var p=vt(e);if(cb.cho&&!cb.cho(p[0],p[1]))return;var c=cb.bd?cb.bd(p[0],p[1]):null;
    cb.keo(c,0,0,Math.pow(1.0015,-e.deltaY),p);cb.xong&&cb.xong()},{passive:false});
}
/* hệ số phóng của phần tử (cỡ chữ A+/A++ dùng CSS zoom; điện thoại bật "trang web cho máy tính" phóng cả body): kích thước thật / kích thước CSS */
function heZoom(e){try{var w=e.offsetWidth,r=e.getBoundingClientRect().width;return w&&r?r/w:1}catch(x){return 1}}
function moiKhung(fn){var cho=false;return function(){if(cho)return;cho=true;requestAnimationFrame(function(){cho=false;fn()})}}

/* thẻ thông tin lô: tiểu khu, khoảnh, lô, trạng thái, diện tích + các cột thêm của gói (cột trống / 0 không hiện) */
function bangLo(l,tieuDe){
  var tt=l.tt,ma=String(tt[3]||'').toUpperCase(),dong=[['Tiểu khu',tt[0]],['Khoảnh',tt[1]],['Lô',tt[2]],
    ['Trạng thái',tt[3]?tt[3]+(TT_TEN[ma]?' – '+TT_TEN[ma]:''):''],['Diện tích',tt[4]!=null?soVN(tt[4],2)+' ha':'']];
  if(l.cot&&l.tc)l.cot.forEach(function(c,j){var v=l.tc[j];if(v!==''&&v!=null&&v!=='0'&&!(/tên trạng thái/i.test(c.n)&&TT_TEN[ma]))dong.push([c.n,v])});
  return el('div',{class:'bdlo'},[el('div',{class:'bdlot',text:'👁 '+tieuDe}),el('table',{},dong.filter(function(d){return d[1]!==''&&d[1]!=null}).map(function(d){
    return el('tr',{},[el('td',{text:d[0]}),el('td',{text:String(d[1])})])}))]);
}
/* khóa so sánh tên xã: bỏ dấu, chữ thường, bỏ chữ "xã/phường/thị trấn" đầu */
function xaKhoa(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/^\s*(xa|phuong|thi tran)\s+/,'').replace(/\s+/g,' ').trim()}
BD.xaKhoa=xaKhoa;
/* tên gói "Xã Tương Dương – Thiết kế BVR" → {xa, loai}; gói mới ghi sẵn nhomXa / loaiBd (XuatGoiBanDo.py v3) */
function tachTenGoi(g){var t=String(g.ten||g.ma||'').trim(),m=t.split(/\s+[–—-]\s+/);
  return {xa:(g.nhomXa||m[0]||t).trim(),loai:(g.loaiBd||(m.length>1?m.slice(1).join(' – '):'')).trim()}}
/* gom danh sách gói theo xã (giữ thứ tự trong ds.json); loại trống → "Bản đồ chính", trùng tên loại → thêm mã gói */
function nhomGoi(ds){var o={};
  ds.forEach(function(g){var t=tachTenGoi(g);g._xa=t.xa;g._loai=t.loai||'Bản đồ chính';(o[t.xa]||(o[t.xa]=[])).push(g)});
  Object.keys(o).forEach(function(x){var dem={};o[x].forEach(function(g){dem[g._loai]=(dem[g._loai]||0)+1});
    o[x].forEach(function(g){if(dem[g._loai]>1)g._loai+=' ('+g.ma+')'})});
  return o}
function ngayChu(n){if(!n)return '';var a=n[0].split('-'),b=n[1].split('-');
  if(n[0]===n[1])return a[2]+'/'+a[1]+'/'+a[0];
  if(a[0]===b[0]&&a[1]===b[1])return a[2]+'-'+b[2]+'/'+a[1]+'/'+a[0];
  if(a[0]===b[0])return a[2]+'/'+a[1]+' - '+b[2]+'/'+b[1]+'/'+b[0];
  return a[2]+'/'+a[1]+'/'+a[0]+' - '+b[2]+'/'+b[1]+'/'+b[0]}
function fmtNgay(s){var m=String(s||'').split('-');return m.length===3?m[2]+'/'+m[1]+'/'+m[0]:s}
function veThuocManHinh(ctx,cv,s,dpr){var mpp=1/s,goal=110*dpr*mpp,b=[5,10,20,50,100,200,250,500,1000,2000,5000,10000,20000,50000];var d=b[0];b.forEach(function(x){if(x<=goal)d=x});
  var w=d*s,x=12*dpr,y=cv.height-14*dpr;ctx.fillStyle='rgba(255,255,255,.8)';ctx.fillRect(x-6*dpr,y-20*dpr,w+60*dpr,26*dpr);ctx.strokeStyle='#000';ctx.lineWidth=2*dpr;
  ctx.beginPath();ctx.moveTo(x,y-6*dpr);ctx.lineTo(x,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w,y-6*dpr);ctx.stroke();ctx.fillStyle='#000';ctx.font=(12*dpr)+'px Arial';ctx.textAlign='left';ctx.textBaseline='alphabetic';
  ctx.fillText(d>=1000?(d/1000)+' km':d+' m',x+w+6*dpr,y)}
/* file .zip (vTools, QGIS…): giải nén ngay trên máy, lấy các file đọc được */
var DUOI_DOC=/\.(shp|dbf|kml|kmz|gpx|geojson|json|mif|mid|xlsx|csv)$/i;
function moZip(fs){
  return Promise.all(fs.map(function(f){
    if(!/\.zip$/i.test(f.name))return [f];
    return f.arrayBuffer().then(function(b){
      try{ZIPR.doc(b)}catch(e){throw new Error('File '+f.name+' không phải file zip hợp lệ.')}
      return ZIPR.doc2(b).catch(function(){throw new Error('Trình duyệt chưa giải nén được '+f.name+' – hãy cập nhật Chrome.')});
    }).then(function(a){
      var ds=a.filter(function(x){return !/\/$/.test(x.n)&&!/(^|\/)(__MACOSX|\.)/.test(x.n)});
      var lay=ds.filter(function(x){return DUOI_DOC.test(x.n)});
      if(!lay.some(function(x){return !/\.dbf$/i.test(x.n)})){
        var ten=ds.map(function(x){return x.n.split('/').pop()}).slice(0,8).join(', ');
        throw new Error('Trong '+f.name+' không có file đọc được'+(ten?' (có: '+ten+(ds.length>8?'…':'')+')':'')+'. Khi xuất từ vTools hãy chọn dạng SHP, KML, GPX hoặc GeoJSON (chưa đọc được TAB, DXF – với MapInfo hãy xuất MIF).');
      }
      return lay.map(function(x){return new File([x.d],x.n.split('/').pop())});
    });
  })).then(function(kq){return [].concat.apply([],kq)});
}

/* ---------- 8. TÌM ĐIỂM / VÙNG ---------- */
/* số: 2135421.5 | 2.135.421,5 | 2135421,5 | 19,2512 | số Excel */
function soDoc(v){
  if(v===''||v==null)return NaN;if(typeof v==='number')return v;
  var s=String(v).replace(/[\s\u00a0]+/g,'');if(!/^[-+]?[\d.,]+$/.test(s))return NaN;
  var d=(s.match(/\./g)||[]).length,c=(s.match(/,/g)||[]).length;
  if(d&&c){if(s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'')}
  else if(c)s=c===1?s.replace(',','.'):s.replace(/,/g,'');
  else if(d>1)s=s.replace(/\./g,'');
  return parseFloat(s);
}
/* độ phút giây: 19°15'04.3" | 19 15 04.3 N (đã tách thành chuỗi) → độ thập phân */
function doDms(s){s=String(s).trim();var m=s.match(/^([-+]?\d+(?:[.,]\d+)?)\s*°\s*(?:(\d+(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|''|”)\s*)?([NSEWBĐTnsewbđt])?$/);
  if(!m)return NaN;var v=soDoc(m[1])+(m[2]?soDoc(m[2])/60:0)+(m[3]?soDoc(m[3])/3600:0);if(/[SWTswt]/.test(m[4]||''))v=-v;return v}
/* cặp số → [E, N] VN-2000 theo KTT của bản đồ nền đang mở; null nếu không phải tọa độ trong vùng Việt Nam
   VN-2000: số lớn (900 000 – 2 700 000) là X (bắc), số nhỏ (100 000 – 900 000) là Y (đông) – nhập theo thứ tự nào cũng được.
   Độ: vĩ độ 7 – 25, kinh độ 101 – 111 (WGS84). */
function capToaDo(p,q){
  if(isNaN(p)||isNaN(q))return null;
  if(Math.abs(p)<360&&Math.abs(q)<360){var la=Math.min(p,q),lo=Math.max(p,q);if(la>7&&la<25&&lo>101&&lo<111){var v=w2v(la,lo,ktt());return {e:v[0],n:v[1],lat:la,lon:lo}}return null}
  var N=Math.max(p,q),E=Math.min(p,q);
  if(N>900000&&N<2700000&&E>100000&&E<900000)return {e:E,n:N};
  return null;
}
/* một dòng nhập tay → {ten, e, n} | {loi} | null (dòng trống)
   Ví dụ: "2135421 512345" · "Điểm 1; 2135421,5; 512345,2" · "19.2512, 104.4987" · "19°15'04\" 104°29'55\"" */
function docDong(s){
  s=String(s||'').trim();if(!s)return null;
  var dms=s.match(/[-+]?\d+(?:[.,]\d+)?\s*°[^°]*?(?=\s+[-+]?\d+(?:[.,]\d+)?\s*°|$)/g);
  if(dms&&dms.length>=2){var a=doDms(dms[0]),b=doDms(dms[1]),t0=s.slice(0,s.indexOf(dms[0])).replace(/[;,:\-–\s]+$/,'').trim();
    var td0=capToaDo(a,b);return td0?{ten:t0,e:td0.e,n:td0.n}:{loi:'Tọa độ độ-phút-giây không nằm trong vùng Việt Nam'}}
  /* tách: tab, chấm phẩy, khoảng trắng; dấu phẩy chỉ là dấu tách khi có ", " hoặc số có dấu chấm thập phân */
  var t=s.replace(/\t|;/g,' ');
  if(/,\s/.test(t)||/\d\.\d+,\s*[-+]?\d/.test(t))t=t.replace(/,(?=\s*[-+]?\d)/g,' ');
  var tk=t.split(/\s+/).filter(Boolean),so=[],ten=[];
  /* số cuối dòng: hai số cuối là tọa độ; phần trước là tên */
  for(var i=tk.length-1;i>=0;i--){var v=soDoc(tk[i]);if(so.length<2&&!isNaN(v))so.unshift(v);else{ten=tk.slice(0,i+1);break}}
  if(so.length<2)return {loi:'Không thấy đủ 2 số tọa độ'};
  var td=capToaDo(so[0],so[1]);
  if(!td)return {loi:'Số '+so[0]+'  '+so[1]+' không phải tọa độ VN-2000 (X ~ 2 1xx xxx, Y ~ 5xx xxx) hay vĩ độ, kinh độ'};
  return {ten:ten.join(' ').replace(/[:\-–]+$/,'').trim(),e:td.e,n:td.n};
}
BD.docDong=docDong;
/* khóa tiêu đề cột: bỏ dấu, chữ thường */
function kCot(h){return String(h==null?'':h).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/\s+/g,' ').trim()}
function loaiCot(h){var k=kCot(h);if(!k)return '';
  if(/^(x|toa do x|xvn|x_vn|north|northing)\b/.test(k))return 'x';
  if(/^(y|toa do y|yvn|y_vn|east|easting)\b/.test(k))return 'y';
  if(/^(vi do|lat|latitude)\b/.test(k))return 'lat';
  if(/^(kinh do|lon|long|lng|longitude)\b/.test(k))return 'lon';
  if(/^(vung|nhom|ma vung|id vung|polygon|thua|ma thua|so hieu vung)\b/.test(k))return 'vung';
  if(/^(ten|so hieu|ma diem|diem|name|ky hieu)\b/.test(k))return 'ten';
  if(/^(stt|tt|so tt)$/.test(k))return 'stt';
  return '';
}
/* bảng (Excel, CSV) → các điểm; cột "Vùng/Nhóm" (nếu có): các điểm cùng giá trị nối thành một vùng theo thứ tự dòng.
   Không có dòng tiêu đề: lấy 2 cột số đầu tiên của mỗi dòng. */
function bangDiem(rows,tenFile){
  var dau=-1,c={};
  for(var i=0;i<Math.min(rows.length,30)&&dau<0;i++){var cc={};(rows[i]||[]).forEach(function(h,j){var l=loaiCot(h);if(l&&cc[l]===undefined)cc[l]=j});
    if((cc.x!==undefined&&cc.y!==undefined)||(cc.lat!==undefined&&cc.lon!==undefined)){dau=i;c=cc;if(c.ten===undefined&&c.stt!==undefined)c.ten=c.stt}}
  var pts=[],loi=[];
  for(var r=dau+1;r<rows.length;r++){var row=rows[r]||[];if(!row.some(function(x){return String(x==null?'':x).trim()!==''}))continue;
    if(row.some(function(x){return /^(vi du|vd)\b/.test(kCot(x))}))continue;   // dòng "Ví dụ" của mẫu
    var td=null,ten='';
    if(dau>=0&&['x','y','lat','lon'].every(function(k){return c[k]===undefined||String(row[c[k]]==null?'':row[c[k]]).trim()===''}))continue;   // dòng chưa ghi tọa độ (chỉ có TT, tên)
    if(dau>=0){var a=c.x!==undefined?soDoc(row[c.x]):NaN,b=c.y!==undefined?soDoc(row[c.y]):NaN;
      td=(!isNaN(a)&&!isNaN(b))?capToaDo(a,b):null;
      if(!td&&c.lat!==undefined){var la=row[c.lat],lo=row[c.lon];la=isNaN(soDoc(la))?doDms(la):soDoc(la);lo=isNaN(soDoc(lo))?doDms(lo):soDoc(lo);td=capToaDo(la,lo)}
      ten=c.ten!==undefined?String(row[c.ten]==null?'':row[c.ten]).trim():'';
      if(!td){loi.push(r+1);continue}}
    else{var so=row.map(soDoc).filter(function(v){return !isNaN(v)});if(so.length<2)continue;td=capToaDo(so[0],so[1]);
      if(!td){loi.push(r+1);continue}var t1=row.filter(function(v){return typeof v==='string'&&isNaN(soDoc(v))&&v.trim()})[0];ten=t1?t1.trim():''}
    var tt={};if(dau>=0)(rows[dau]||[]).forEach(function(h,j){var v=row[j];if(h!==''&&h!=null&&v!==''&&v!=null)tt[String(h).trim()]=String(v)});
    pts.push({ten:ten||('Điểm '+(pts.length+1)),e:Math.round(td.e*10)/10,n:Math.round(td.n*10)/10,vung:dau>=0&&c.vung!==undefined?String(row[c.vung]==null?'':row[c.vung]).trim():'',tt:tt,dong:r+1})}
  if(!pts.length)throw new Error('Không tìm thấy tọa độ trong '+tenFile+'. Bảng cần có cột X, Y (VN-2000) hoặc Vĩ độ, Kinh độ; dòng có chữ "Ví dụ" được bỏ qua.'+(loi.length?' (Các dòng '+loi.slice(0,8).join(', ')+(loi.length>8?'…':'')+' có tọa độ sai.)':''));
  var out=[],nhom={},thuTu=[];
  pts.forEach(function(p){if(p.vung){if(!nhom[p.vung]){nhom[p.vung]=[];thuTu.push(p.vung)}nhom[p.vung].push(p)}else out.push({ten:p.ten,loai:'diem',ds:[[p.e,p.n]],tt:p.tt})});
  thuTu.forEach(function(v){var a=nhom[v],ring=[];a.forEach(function(p){ring.push(p.e,p.n)});
    if(a.length>=3)out.push({ten:/^v[uù]ng\b/i.test(v)?v:'Vùng '+v,loai:'vung',ds:[[ring]],tt:{'Số đỉnh':String(a.length)}});
    else a.forEach(function(p){out.push({ten:p.ten,loai:'diem',ds:[[p.e,p.n]],tt:p.tt})})});
  out.loi=loi;return out;
}
BD.bangDiem=bangDiem;
function docCsv(t){var dong=t.replace(/^\ufeff/,'').split(/\r?\n/),sep=/;/.test(dong[0]||'')?';':/\t/.test(dong[0]||'')?'\t':',';
  return dong.map(function(l){var a=[],cur='',q=false;for(var i=0;i<l.length;i++){var ch=l[i];if(q){if(ch==='"'){if(l[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
    else if(ch==='"')q=true;else if(ch===sep){a.push(cur);cur=''}else cur+=ch}a.push(cur);return a})}
/* đọc các file tìm kiếm → [{ten, loai, ds, tt, file}] */
function docFileTim(fs){
  return moZip(fs).then(function(fs){
    var goc=function(f){return f.name.replace(/\.[^.]+$/,'').toLowerCase()},dbf={},mid={};
    fs.forEach(function(f){if(/\.dbf$/i.test(f.name))dbf[goc(f)]=f;if(/\.mid$/i.test(f.name))mid[goc(f)]=f});
    var tab=fs.filter(function(f){return /\.(tab|map|id|dat)$/i.test(f.name)});
    var chinh=fs.filter(function(f){return !/\.(dbf|shx|prj|cpg|qix|sbn|sbx|mid|tab|map|id|dat|ind)$/i.test(f.name)});
    if(!chinh.length){
      if(tab.length)throw new Error('File MapInfo dạng TAB (.tab, .map, .dat, .id) là dạng nhị phân, điện thoại không đọc được.\n\nTrong MapInfo: File → Save Copy As… không được; hãy dùng Table → Export (Xuất bảng) → chọn "MapInfo Interchange (*.mif)" – được 2 file .mif và .mid, chọn cả hai. Hoặc trong QGIS: chuột phải lớp → Export → Save Features As… → GeoJSON / ESRI Shapefile.');
      throw new Error('Hãy chọn file .shp (kèm .dbf cùng tên) hoặc .mif (kèm .mid cùng tên).');
    }
    return Promise.all(chinh.map(function(f){var ten=f.name.toLowerCase();
      var p;
      if(/\.xlsx$/.test(ten)){if(typeof nvdsDocXlsx!=='function'||!window.ZIPR)return Promise.reject(new Error('Ứng dụng chưa có bộ đọc Excel – hãy tải lại ứng dụng.'));
        p=f.arrayBuffer().then(function(b){return ZIPR.doc2(b)}).then(function(z){var bangs=nvdsDocXlsx(z),loi=null;
          for(var i=0;i<bangs.length;i++){try{return bangDiem(bangs[i].rows,f.name)}catch(e){loi=loi||e}}throw loi||new Error('File Excel trống.')})}
      else if(/\.xls$/.test(ten))p=Promise.reject(new Error('File '+f.name+' là Excel cũ (.xls). Mở bằng Excel rồi "Lưu thành" .xlsx.'));
      else if(/\.(csv|txt)$/.test(ten))p=f.text().then(function(t){return bangDiem(docCsv(t),f.name)});
      else if(/\.mif$/.test(ten))p=Promise.all([f.text(),mid[goc(f)]?mid[goc(f)].text():null]).then(function(t){return docMif(t[0],t[1])});
      else p=docFile(f,dbf[goc(f)]);
      return p.then(function(a){a.forEach(function(x){x.file=f.name});return a});
    })).then(function(kq){var a=[].concat.apply([],kq);a.loi=[].concat.apply([],kq.map(function(x){return x.loi||[]}));return a});
  });
}
BD.docFileTim=docFileTim;
/* lô giao với vùng: lô có điểm đặt nhãn nằm trong vùng hoặc chứa một đỉnh của vùng (gần đúng, đủ để biết vùng nằm ở lô nào) */
function loTrongVung(poly){if(!GOI)return [];var ox=GOI.ox,oy=GOI.oy,b=hop(poly),kq=[];
  for(var i=0;i<GOI.lo.length;i++){var l=GOI.lo[i],bb=l.bb;if(bb[2]+ox<b[0]||bb[0]+ox>b[2]||bb[3]+oy<b[1]||bb[1]+oy>b[3])continue;
    var p=diemNhan(l),co=trongVong(p[0]+ox,p[1]+oy,poly);
    if(!co){var r0=poly[0];for(var k=0;k<r0.length&&!co;k+=2)if(trongVong(r0[k]-ox,r0[k+1]-oy,l.r))co=true}
    if(co)kq.push(l)}
  return kq}
function tenLo(l){var t=l.tt;return 'TK '+t[0]+', khoảnh '+t[1]+', lô '+t[2]+(t[3]?' – '+t[3]:'')+(t[4]!=null?' ('+soVN(t[4],2)+' ha)':'')}
function idMoi(){return 'T'+Date.now().toString(36)+Math.random().toString(36).slice(2,5)}
function themTim(it,nguon){
  var o={id:idMoi(),ten:it.ten,loai:it.loai,nguon:nguon||it.file||'',tt:it.tt||null,hien:true};
  if(it.loai==='duong')o.ds=it.ds.map(function(a){return gon(a,0.5)});
  else if(it.loai==='vung')o.ds=it.ds.map(function(pg){return pg.map(function(a){return gon(a,0.3)})});
  else o.ds=it.ds;
  S.tim.push(o);return o}
BD._themTim=themTim;
/* tâm của một kết quả (để đưa bản đồ tới) */
function hopTim(ds){return hopLop(ds.map(function(T){return {loai:T.loai,ds:T.ds,hien:true}}))}
/* thông tin một kết quả: tọa độ, lô chứa điểm / các lô trong vùng, diện tích, chiều dài, thuộc tính trong file */
function thongTin(T){
  var a=[];
  if(T.loai==='diem'){
    T.ds.slice(0,5).forEach(function(p){var ll=v2w(p[0],p[1],ktt()),l=loTai(p[0],p[1]);
      a.push(el('div',{},['X = '+so(p[1],1)+'  Y = '+so(p[0],1)+' · '+ll[0].toFixed(6)+', '+ll[1].toFixed(6)]));
      a.push(el('div',{class:'mut',text:l?'Thuộc: '+tenLo(l):GOI?'Ngoài các lô của bản đồ nền đang mở':'Chưa mở bản đồ nền'}))});
    if(T.ds.length>5)a.push(el('div',{class:'hint',text:'… và '+(T.ds.length-5)+' điểm khác'}));
  }else if(T.loai==='vung'){
    var s=0,ls=[],da={};T.ds.forEach(function(p){s+=dienTich(p);loTrongVung(p).forEach(function(l){var k=l.tt.slice(0,3).join('|');if(!da[k]){da[k]=1;ls.push(l)}})});
    a.push(el('div',{},['Diện tích: '+soVN(s/10000,s<1e4?3:2)+' ha']));
    if(GOI)a.push(el('div',{class:'mut',text:ls.length?'Các lô trong vùng ('+ls.length+'): '+ls.slice(0,15).map(function(l){return 'TK '+l.tt[0]+'/k'+l.tt[1]+'/lô '+l.tt[2]+(l.tt[3]?' '+l.tt[3]:'')}).join('; ')+(ls.length>15?'; …':''):'Không trùng lô nào của bản đồ nền đang mở'}));
  }else{var d=0;T.ds.forEach(function(x){d+=doDai(x)});a.push(el('div',{},['Chiều dài: '+(d>=1000?soVN(d/1000,2)+' km':Math.round(d)+' m')]))}
  if(T.tt){var ks=Object.keys(T.tt).filter(function(k){var v=T.tt[k];return v!==''&&v!=null}).slice(0,12);
    if(ks.length)a.push(el('table',{class:'bdtt'},ks.map(function(k){return el('tr',{},[el('td',{text:k}),el('td',{text:String(T.tt[k])})])})))}
  return a;
}
var MAU_TIM={diem:'#8e24aa',duong:'#ff6d00',vung:'#ff6d00'};
function veTim(ctx,X,Y,k,chon){
  S.tim.forEach(function(T){if(T.hien===false)return;var sang=T.id===chon,m=sang?'#00b0ff':MAU_TIM[T.loai];
    ctx.lineJoin='round';ctx.lineCap='round';
    if(T.loai==='vung'){T.ds.forEach(function(pg){ctx.beginPath();pg.forEach(function(a){for(var i=0;i<a.length;i+=2)ctx[i?'lineTo':'moveTo'](X(a[i]),Y(a[i+1]));ctx.closePath()});
      ctx.fillStyle=hex2rgba(m,sang?0.3:0.18);ctx.fill('evenodd');ctx.strokeStyle='#fff';ctx.lineWidth=5*k;ctx.stroke();ctx.strokeStyle=m;ctx.lineWidth=2.5*k;ctx.stroke()})}
    else if(T.loai==='duong'){T.ds.forEach(function(a){ctx.beginPath();for(var i=0;i<a.length;i+=2)ctx[i?'lineTo':'moveTo'](X(a[i]),Y(a[i+1]));
      ctx.strokeStyle='#fff';ctx.lineWidth=5*k;ctx.stroke();ctx.strokeStyle=m;ctx.lineWidth=2.5*k;ctx.stroke()})}
    else T.ds.forEach(function(p){var x=X(p[0]),y=Y(p[1]),r=7*k*CO_DIEM;
      ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y-r*2.2,r,Math.PI*0.75,Math.PI*2.25);ctx.closePath();ctx.fillStyle=m;ctx.fill();ctx.lineWidth=2*k;ctx.strokeStyle='#fff';ctx.stroke();
      ctx.beginPath();ctx.arc(x,y-r*2.2,r*0.38,0,7);ctx.fillStyle='#fff';ctx.fill()});
    /* tên: điểm – cạnh điểm (khi ít điểm); vùng, đường – giữa khung bao */
    var b=hopTim([T]);if(!b)return;ctx.font='bold '+(12*k)+'px Arial';ctx.textBaseline='middle';ctx.lineWidth=3*k;ctx.strokeStyle='#fff';ctx.fillStyle=sang?'#005b85':(T.loai==='diem'?'#5e1470':'#b34700');
    if(T.loai==='diem'){if(T.ds.length===1){ctx.textAlign='left';var px=X(T.ds[0][0])+(2+7*CO_DIEM)*k,py=Y(T.ds[0][1])-15*k*CO_DIEM;ctx.strokeText(T.ten,px,py);ctx.fillText(T.ten,px,py)}}
    else{ctx.textAlign='center';var cx=X((b[0]+b[2])/2),cy=Y((b[1]+b[3])/2);ctx.strokeText(T.ten,cx,cy);ctx.fillText(T.ten,cx,cy)}
  })}
/* kết quả gần chỗ chạm (px canvas) */
function timTai(x,y,X,Y,k){var tot=null,dm=Math.max(24,12*CO_DIEM+10)*k;
  S.tim.forEach(function(T){if(T.hien===false)return;
    if(T.loai==='diem')T.ds.forEach(function(p){var d=Math.hypot(X(p[0])-x,Y(p[1])-15*k*CO_DIEM-y);if(d<dm){dm=d;tot=T}});
    else if(T.loai==='vung'&&!tot){var e=null;T.ds.forEach(function(pg){if(e)return;var a=pg[0],pts=[];for(var i=0;i<a.length;i+=2)pts.push(X(a[i]),Y(a[i+1]));if(trongVong(x,y,[pts]))e=T});if(e)tot=e}});
  return tot}

/* ---------- 9. MÀN XEM BẢN ĐỒ ---------- */
var CSS_DA=false;
function css(){if(CSS_DA)return;CSS_DA=true;var s=document.createElement('style');s.textContent=
  'main.bd{max-width:none;padding:0}.bdbar{display:flex;gap:6px;padding:8px;flex-wrap:wrap;align-items:center;background:#fff;border-bottom:1px solid var(--line)}'+
  '.bdbar select{flex:1;min-width:150px;padding:8px}.bdbar select.bdloai{min-width:140px}.bdbar button{padding:8px 10px}.bdcv{display:block;width:calc(100% - '+(2*KHUNG_MEP)+'px);margin:6px auto;touch-action:none;background:#eef2ef;border:1px solid var(--line);border-radius:6px}'+
  '.bdinfo{background:#fff;border-top:1px solid var(--line);padding:6px 10px;font-size:15px;line-height:1.35}.bdinfo b{color:var(--g)}.bdinfo .mut{font-size:13px}'+
  '.bdlo{margin:6px 0;border:1px solid #e0b400;background:#fffbe6;border-radius:8px;padding:6px 8px}.bdlot{font-weight:600;margin-bottom:2px}'+
  '.bdlo table,.bdtt{border-collapse:collapse;width:100%;font-size:14px}.bdlo td,.bdtt td{padding:2px 4px;border-top:1px solid #f0e2a8;vertical-align:top}.bdlo td:first-child,.bdtt td:first-child{color:var(--mut);width:42%}'+
  '.bdtimc{margin:6px 0;border:1px solid #b07cc6;background:#faf3fd;border-radius:8px;padding:6px 8px}'+
  '.bdlop{padding:10px}.bdlop .ln{display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:8px 0}.bdlop .ln .tn{flex:1;min-width:0;overflow-wrap:anywhere}'+
  '.bdlop .sw{width:16px;height:16px;border-radius:50%;flex:none;border:2px solid #fff;box-shadow:0 0 0 1px #999}'+
  '.bdtab{display:flex;gap:4px;margin:6px 0 10px;flex-wrap:wrap}.bdtab button{flex:1;padding:8px 6px}.bdf label{display:block;margin:8px 0 2px;font-size:14px;color:var(--mut)}'+
  '.bdf textarea,.bdf input[type=text]{width:100%}.bdf .hang{display:flex;gap:8px}.bdf .hang>*{flex:1;min-width:0}';
  document.head.appendChild(s)}

BD.mo=function(){
  css();nap();tatGps();
  show([msgCard('Đang mở bản đồ…')],boot);
  taiDs().catch(function(e){DS_GOI=[];return []}).then(function(ds){
    /* gói đã chọn lần trước không còn trong danh sách (đổi mã gói / xóa) → chọn gói khác: ưu tiên cùng xã */
    var co=function(ma){return ds.some(function(g){return g.ma===ma})};
    nhomGoi(ds);   // gắn _xa cho từng gói
    if(S.goi&&!co(S.goi)&&ds.length){var cu=(S.goiTen||''),nh=nhomGoi(ds),xa=cu?tachTenGoi({ten:cu}).xa:'';
      var cungMa=ds.filter(function(g){return g.ma.toLowerCase().indexOf(S.goi.toLowerCase())===0})[0];
      S.goi=((nh[xa]||[])[0]||cungMa||ds[0]).ma;S.xem=null;luu(1)}
    if(!S.goi&&ds.length)S.goi=ds[0].ma;
    /* mở từ một điểm biến động rừng (index.html đặt window.BDR_TAM): chuyển bản đồ nền sang xã của điểm (nếu có gói) */
    if(window.BDR_TAM&&ds.length){var k=xaKhoa(BDR_TAM.xa),nh2=nhomGoi(ds),xs=Object.keys(nh2).filter(function(x){return xaKhoa(x)===k})[0];
      if(xs&&!nh2[xs].some(function(x){return x.ma===S.goi})){var ma2=(S.loaiXa||{})[xs],g2=nh2[xs].filter(function(x){return x.ma===ma2})[0]||nh2[xs][0];S.goi=g2.ma;S.xem=null}}
    /* tải gói lỗi (file chưa có trên máy chủ…) → báo rồi thử gói khác trong danh sách, không để màn hình trống */
    var thu=function(ma,da){return moGoi(ma).then(function(g){if(g){S.goi=ma;S.goiTen=g.g.nhomXa||g.g.ten;luu(1)}return g}).catch(function(e){
      thongBao(errMsg(e)+(ds.length>1?' Đã chuyển sang bản đồ nền khác.':''),5000);da[ma]=1;
      var g0=ds.filter(function(g){return g.ma===ma})[0],con=ds.filter(function(g){return !da[g.ma]});
      var k=con.filter(function(g){return g0&&g._xa&&g._xa===g0._xa})[0]||con[0];return k?thu(k.ma,da):null})};   // ưu tiên gói khác của cùng xã
    return S.goi?thu(S.goi,{}):null;
  }).then(manXem);
};

function manXem(){
  css();
  /* chọn bản đồ nền: ô 1 = xã, ô 2 = loại bản đồ của xã (hiện trạng, thiết kế BVR, DVMTR…) – ô 2 chỉ hiện khi xã có từ 2 loại */
  var nhom=nhomGoi(DS_GOI||[]),gHien=GOI?(DS_GOI||[]).filter(function(g){return g.ma===GOI.g.ma})[0]:null;
  var xaHien=gHien?gHien._xa:(GOI?tachTenGoi(GOI.g).xa:'');
  var chonGoi=function(ma,giuKhung){S.goi=ma;if(!giuKhung)S.xem=null;var g=(DS_GOI||[]).filter(function(x){return x.ma===ma})[0];if(g){(S.loaiXa||(S.loaiXa={}))[g._xa]=ma;if(giuKhung)S.loaiBd=g._loai}luu(1);
    var cu=GOI;show([msgCard('Đang tải bản đồ nền…')],boot);moGoi(S.goi).then(function(g2){if(g2){S.goiTen=g2.g.nhomXa||g2.g.ten;luu(1)}}).catch(function(e){alert(errMsg(e)+(cu?'\nVẫn dùng bản đồ nền đang mở.':''));GOI=cu;if(cu)S.goi=cu.g.ma;luu(1)}).then(manXem)};
  var sel=el('select',{title:'Xã',onchange:function(){
    if(!sel.value){chonGoi('');return}
    var ds=nhom[sel.value]||[],nho=(S.loaiXa||{})[sel.value];
    var g=ds.filter(function(x){return x.ma===nho})[0]||ds.filter(function(x){return x._loai===S.loaiBd})[0]||ds[0];if(g)chonGoi(g.ma)}},
    [el('option',{value:'',text:DS_GOI&&DS_GOI.length?'— Không dùng bản đồ nền —':'(chưa có bản đồ nền)'})]);
  Object.keys(nhom).forEach(function(x){sel.appendChild(el('option',{value:x,text:x}))});sel.value=GOI&&nhom[xaHien]?xaHien:'';
  var selLoai=null;
  if(GOI&&nhom[xaHien]&&nhom[xaHien].length>1){
    selLoai=el('select',{class:'bdloai',title:'Loại bản đồ',onchange:function(){chonGoi(selLoai.value,true)}},
      nhom[xaHien].map(function(g){return el('option',{value:g.ma,text:g._loai})}));
    selLoai.value=GOI.g.ma;
  }
  var cv=el('canvas',{class:'bdcv'}),info=el('div',{class:'bdinfo'}),cham=null,nutMat;
  var bar=el('div',{class:'bdbar'},[sel,selLoai,
    el('button',{class:'s',text:'📍',title:'Về vị trí của tôi',onclick:function(){if(GPS.e){V.cx=GPS.e;V.cy=GPS.n;if(V.s<0.5)V.s=1;ve();luuXem()}else thongBao(GPS.loi||'Đang chờ GPS…',3000)}}),
    nutMat=el('button',{class:S.xemLo?'p':'s',text:'👁 Lô',title:'Bật/tắt xem thông tin lô',onclick:function(){S.xemLo=!S.xemLo;luu();nutMat.className=S.xemLo?'p':'s';
      if(S.xemLo&&!cham)thongBao('Chạm vào lô trên bản đồ để xem thông tin.',2500);ve()}}),
    el('button',{class:'s',text:'🎯 Đo điểm',onclick:function(){doDiem(function(k){cham={e:k.e,n:k.n,acc:k.acc,so:k.so};V.cx=k.e;V.cy=k.n;if(V.s<1)V.s=2;ve();luuXem()})}}),
    el('button',{class:'s',text:'➕ Tạo điểm',title:'Tạo điểm tại tâm bản đồ (dấu +) hoặc vị trí GPS',onclick:function(){taoDiem()}}),
    el('button',{class:'p',text:'🔍 Tìm điểm / vùng',onclick:function(){moTim(sauTim)}})]);
  var dsTim=el('div',{class:'bdlop'});
  show([bar,cv,info,dsTim],function(){tatGps();boot()});
  $('app').className='bd';
  var V=S.xem;
  var dprNow=Math.min(window.devicePixelRatio||1,2.5);
  /* khung bản đồ cao khoảng 55% màn hình (máy tính 75%) trừ 1 cm để còn chỗ vuốt trang xuống danh sách; tính theo cỡ chữ (zoom) đang dùng */
  /* 01/01/2027 (c): khung nhỏ hơn màn hình – chừa 18px mỗi bên và phần dưới để vuốt trang lên (kéo giữa khung là kéo bản đồ).
     Đo lại chiều cao thật sau khi đặt (cỡ chữ A+/A++ dùng CSS zoom – một số bản Chrome tính khác) rồi chỉnh cho đúng. */
  var coKhung=function(){var z=heZoom(cv),vh=window.innerHeight,hp=Math.max(180,Math.round(vh*(window.innerWidth>=980?KHUNG_MT:KHUNG_DT))-KHUNG_TRU);
    cv.style.height=Math.round(hp/z)+'px';
    var rh=cv.getBoundingClientRect().height;if(rh>0&&Math.abs(rh-hp)>2)cv.style.height=Math.round(hp/z*hp/rh)+'px';
    var r=cv.getBoundingClientRect();cv.width=Math.round(r.width*dprNow);cv.height=Math.round(r.height*dprNow)};
  coKhung();
  var denHop=function(b,he){if(!b)return;var w=Math.max(60,b[2]-b[0]),h=Math.max(60,b[3]-b[1]);
    V={cx:(b[0]+b[2])/2,cy:(b[1]+b[3])/2,s:Math.min(50,Math.min(cv.width/w,cv.height/h)*(he||0.85))}};
  var vuaKhung=function(){var b=GOI?[GOI.g.bbox[0],GOI.g.bbox[1],GOI.g.bbox[2],GOI.g.bbox[3]]:hopTim(S.tim);if(!b){V={cx:500000,cy:2130000,s:0.02};return}
    denHop(b,0.88);if(!GOI&&S.tim.length===1&&S.tim[0].loai==='diem')V.s=1;ve();luuXem()};
  var luuXem=function(){S.xem=V;luu()};
  var X=function(e){return cv.width/2+(e-V.cx)*V.s},Y=function(n){return cv.height/2-(n-V.cy)*V.s};
  var ve=function(nhanh){var ctx=cv.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
    var lc=S.xemLo?(cham?loTai(cham.e,cham.n):GPS.e?loTai(GPS.e,GPS.n):null):null;
    /* chữ bản đồ nền to dần khi phóng to (hệ số 1,2 – 3,2 theo số px màn hình / mét) */
    var bt=Object.assign({},BT_XEM,{f:Math.max(1.2,Math.min(3.2,V.s/dprNow*1.6))});
    veBanDo(ctx,{x:0,y:0,w:cv.width,h:cv.height,cx:V.cx,cy:V.cy,s:V.s},{mm:3.2*dprNow,dpr:dprNow,gps:1,cham:cham,sang:lc,nhanh:nhanh,bt:bt,
      tim:function(c,X2,Y2){veTim(c,X2,Y2,dprNow,S.chon)}});
    veDiemBdr(ctx,dprNow);
    veThuocManHinh(ctx,cv,V.s,dprNow);
    veTam(ctx,dprNow);
    if(!nhanh)veInfo()};
  var veNhanh=moiKhung(function(){ve(true)});
  /* dấu + ở tâm khung bản đồ (01/01/2027 e) – viền trắng để thấy trên mọi nền */
  function veTam(ctx,k){var x=cv.width/2,y=cv.height/2,r=13*k,g=3*k;ctx.save();ctx.lineCap='round';
    [['rgba(255,255,255,.9)',4.5*k],['#111',1.8*k]].forEach(function(n){ctx.strokeStyle=n[0];ctx.lineWidth=n[1];ctx.beginPath();
      ctx.moveTo(x-r,y);ctx.lineTo(x-g,y);ctx.moveTo(x+g,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r);ctx.lineTo(x,y-g);ctx.moveTo(x,y+g);ctx.lineTo(x,y+r);ctx.stroke()});
    ctx.restore()}
  /* ➕ Tạo điểm: tại tâm bản đồ, vị trí GPS hiện tại hoặc đo trung bình nhiều lần → thêm vào "Điểm / vùng đã tìm" */
  function taoDiem(){
    var ten=el('input',{type:'text',value:'Điểm '+(S.tim.length+1)}),ttGps=el('div',{class:'hint'});
    var them=function(e,n,nguon,tt){var nm=ten.value.trim()||('Điểm '+(S.tim.length+1));
      var T=themTim({ten:nm,loai:'diem',ds:[[Math.round(e*10)/10,Math.round(n*10)/10]],tt:tt||null},nguon);ov.remove();sauTim([T]);thongBao('Đã tạo điểm "'+nm+'".',2500)};
    var nutGps=el('button',{class:'s',text:'📍 Vị trí của tôi (GPS)',onclick:function(){if(!GPS.e){alert(GPS.loi||'Chưa bắt được GPS, chờ thêm.');return}
      them(GPS.e,GPS.n,'GPS',{'Sai số GPS':'±'+Math.round(GPS.acc)+' m'})}});
    var capGps=function(){if(!document.body.contains(ov))return false;nutGps.disabled=!GPS.e;
      ttGps.textContent=GPS.e?'GPS: X = '+so(GPS.n,1)+', Y = '+so(GPS.e,1)+' (±'+Math.round(GPS.acc)+' m)':(GPS.loi||'Đang bắt GPS…')};
    var ov=el('div',{class:'xlov'},[el('div',{class:'xlbox bdf'},[el('div',{class:'gt',text:'➕ Tạo điểm'}),
      el('label',{text:'Tên điểm'}),ten,
      el('div',{style:'display:flex;flex-direction:column;gap:8px;margin-top:12px'},[
        el('button',{class:'p',text:'✛ Tâm bản đồ (dấu +)',onclick:function(){them(V.cx,V.cy,'Tâm bản đồ')}}),
        el('div',{class:'hint',text:'Tâm: X = '+so(V.cy,1)+', Y = '+so(V.cx,1)+(loTai(V.cx,V.cy)?' · '+tenLo(loTai(V.cx,V.cy)):'')}),
        nutGps,ttGps,
        el('button',{class:'s',text:'🎯 Đo điểm (đứng yên, lấy trung bình nhiều lần)',onclick:function(){var nm=ten.value;ov.remove();
          doDiem(function(k){ov=el('div',{});ten.value=nm;them(k.e,k.n,'Đo GPS',{'Sai số':'±'+Math.round(k.acc)+' m','Số lần đo':String(k.so)})})}}),
        el('button',{class:'s',text:'Đóng',onclick:function(){ov.remove()}})])])]);
    document.body.appendChild(ov);capGps();batGps(capGps);
  }
  function veInfo(){
    var kq=[];
    if(GPS.e){kq.push(el('div',{},[el('b',{text:'📍 Vị trí của tôi: '}),'X = '+so(GPS.n,1)+'  Y = '+so(GPS.e,1)+' (±'+Math.round(GPS.acc)+' m)']));
      if(GPS.acc>30)kq.push(el('div',{class:'mut',style:'color:#a05a00'},[GPS.acc>=500?'⚠️ Sai số rất lớn – có thể Chrome chỉ được dùng vị trí gần đúng. ':'⚠️ GPS chưa ổn định, chờ thêm hoặc ra chỗ thoáng. ',
        el('span',{class:'link',text:'Cách khắc phục',onclick:function(){alert(HD_GPS)}})]));
      var l=S.xemLo?loTai(GPS.e,GPS.n):null;if(l)kq.push(el('div',{class:'mut',text:'Đang đứng ở: '+tenLo(l)}))}
    else kq.push(el('div',{class:'mut',text:GPS.loi||'Đang bắt GPS…'}));
    var T=S.chon?S.tim.filter(function(t){return t.id===S.chon})[0]:null;
    if(T)kq.push(el('div',{class:'bdtimc'},[el('div',{class:'bdlot',text:'🔍 '+T.ten}),el('div',{},thongTin(T)),
      el('div',{class:'hint'},[el('span',{class:'link',text:'Bỏ chọn',onclick:function(){S.chon='';luu();ve()}})])]));
    if(cham){var ll=v2w(cham.e,cham.n,ktt()),l2=loTai(cham.e,cham.n);
      kq.push(el('div',{},[el('b',{text:cham.so?'🎯 Điểm đo: ':'✛ Điểm chạm: ',style:'color:#d00'}),'X = '+so(cham.n,1)+'  Y = '+so(cham.e,1)+(cham.so?' (±'+Math.round(cham.acc)+' m, '+cham.so+' lần đo)':'')]),
        el('div',{class:'mut',text:'WGS84: '+ll[0].toFixed(6)+', '+ll[1].toFixed(6)+(l2&&!S.xemLo?' · '+tenLo(l2):'')}))}
    if(S.xemLo){var lx=cham?loTai(cham.e,cham.n):GPS.e?loTai(GPS.e,GPS.n):null;
      kq.push(lx?bangLo(lx,cham?'Lô tại điểm chạm':'Lô đang đứng'):el('div',{class:'hint',text:'👁 Chạm vào lô trên bản đồ để xem thông tin.'}))}
    if(BDRD&&BDRD.length){var chua=BDRD.filter(function(p){return !p.d.xong}).length;
      kq.push(el('div',{},[el('b',{text:'📍 Biến động rừng: ',style:'color:#c00'}),BDRD.length+' điểm ('+chua+' chưa kiểm tra – đỏ, '+(BDRD.length-chua)+' đã kiểm tra – xanh). Chạm vào điểm để nhập/xem kết quả.']))}
    kq.push(el('div',{class:'mut',text:'✛ Tâm bản đồ: X = '+so(V.cy,1)+'  Y = '+so(V.cx,1)}));
    kq.push(el('div',{class:'mut',text:'VN-2000 múi 3°, KTT '+kttChu(ktt())+(GOI?' · '+GOI.g.ten:'')}));
    info.innerHTML='';kq.forEach(function(x){info.appendChild(x)});
  }
  function veDsTim(){
    dsTim.innerHTML='';
    dsTim.appendChild(el('div',{class:'gt',text:'Điểm / vùng đã tìm ('+S.tim.length+')'}));
    if(!S.tim.length)dsTim.appendChild(el('div',{class:'hint',text:'Bấm "🔍 Tìm điểm / vùng" để nhập tọa độ, tìm lô theo tiểu khu – khoảnh – lô, hoặc mở file Excel, GeoJSON, KML, GPX, SHP, MIF… Kết quả hiện trên bản đồ, kèm lô chứa điểm hoặc các lô trong vùng.'}));
    S.tim.forEach(function(T,i){
      var ck=el('input',{type:'checkbox'});ck.checked=T.hien!==false;ck.onchange=function(){T.hien=ck.checked;luu();ve()};
      var mo=T.loai==='diem'?T.ds.length+' điểm':T.loai==='vung'?(function(){var s=0;T.ds.forEach(function(p){s+=dienTich(p)});return 'Vùng '+soVN(s/10000,s<1e4?3:2)+' ha'})():'Đường';
      dsTim.appendChild(el('div',{class:'ln'},[ck,el('span',{class:'sw',style:'background:'+MAU_TIM[T.loai]}),
        el('div',{class:'tn'},[el('div',{text:T.ten}),el('div',{class:'hint',text:mo+(T.nguon?' · '+T.nguon:'')})]),
        el('button',{class:'s',text:'🔍',title:'Đến chỗ này',onclick:function(){denTim(T)}}),
        el('button',{class:'d',text:'🗑',title:'Xóa',onclick:function(){S.tim.splice(i,1);if(S.chon===T.id)S.chon='';luu(1);ve();veDsTim()}})]));
    });
    if(S.tim.length>1)dsTim.appendChild(el('p',{},[el('span',{class:'link',text:'🔍 Xem tất cả',onclick:function(){denHop(hopTim(S.tim.filter(function(t){return t.hien!==false})));ve();luuXem();window.scrollTo(0,0)}}),' · ',
      el('span',{class:'link',text:'Xóa tất cả',onclick:function(){if(confirm('Xóa tất cả '+S.tim.length+' kết quả tìm?')){S.tim=[];S.chon='';luu(1);ve();veDsTim()}}})]));
    dsTim.appendChild(el('div',{class:'gt',text:'Bản đồ nền'}));
    dsTim.appendChild(el('div',{class:'hint',text:(GOI?(GOI.g.ten+' – cập nhật '+fmtNgay(GOI.g.ngay)+', '+GOI.lo.length+' lô. Đã lưu trên máy, dùng được khi không có mạng.'):'Chưa có bản đồ nền. Quản trị xuất bằng QGIS (XuatGoiBanDo.py) rồi tải lên thư mục bando/ của ứng dụng.')+' · Mã bản đồ: '+BD.PHIEN}));
    if(GOI)dsTim.appendChild(el('p',{},[el('span',{class:'link',text:'⟳ Tải lại bản đồ nền từ máy chủ',onclick:function(){if(!navigator.onLine){alert('Cần có mạng.');return}
      show([msgCard('Đang tải lại…')],boot);taiDs().then(function(){return moGoi(S.goi,true)}).catch(function(e){alert(errMsg(e))}).then(manXem)}})]));
  }
  function denTim(T){S.chon=T.id;luu();var b=hopTim([T]);denHop(b);if(T.loai==='diem'&&T.ds.length===1)V.s=1.2;ve();luuXem();window.scrollTo(0,0)}
  /* sau khi thêm kết quả: đưa bản đồ tới kết quả mới */
  function sauTim(moi){if(!moi||!moi.length)return;luu(1);veDsTim();if(moi.length===1)denTim(moi[0]);else{S.chon='';denHop(hopTim(moi));ve();luuXem()}}
  cuChi(cv,{bd:function(){return {cx:V.cx,cy:V.cy,s:V.s}},
    keo:function(c,dx,dy,k,m){var s=c.s*k,wx=c.cx+(m[0]-cv.width/2)/c.s,wy=c.cy-(m[1]-cv.height/2)/c.s;
      V.s=Math.max(0.002,Math.min(50,s));V.cx=wx-(m[0]+dx-cv.width/2)/V.s;V.cy=wy+(m[1]+dy-cv.height/2)/V.s;veNhanh()},
    xong:function(){ve();luuXem()},
    cham:function(x,y){var dg=diemBdrTai(x,y);if(dg&&typeof window.bdrMoDiem==='function'){window.bdrMoDiem(dg.d.ma,function(){manXem()});return}
      var T=timTai(x,y,X,Y,dprNow);
      if(T&&T.loai==='diem'){S.chon=T.id;cham=null;luu();ve();return}
      S.chon=T?T.id:'';cham={e:V.cx+(x-cv.width/2)/V.s,n:V.cy-(y-cv.height/2)/V.s};luu();ve()}});
  window.addEventListener('resize',function rs(){if(!document.body.contains(cv)){window.removeEventListener('resize',rs);return}coKhung();ve()});
  batGps(function(){if(!document.body.contains(cv))return false;ve()});
  if(!V||!V.s)vuaKhung();
  /* ---- điểm kiểm tra biến động rừng (index.html: window.bdrBanDoDiem lọc theo quyền / xã của bản đồ nền) ----
     đỏ = chưa kiểm tra, xanh lá = đã kiểm tra */
  var BDRD=[],tam=window.BDR_TAM;window.BDR_TAM=null;
  function doiDiem(d){var p=null;
    if(d.x!==''&&d.y!==''&&d.x!=null&&d.y!=null){p=[+d.y,+d.x];if(Math.abs(ktt()-104.75)>1e-6){var ll=v2w(+d.y,+d.x,104.75);p=w2v(ll[0],ll[1],ktt())}}
    else if(d.lat!==''&&d.lon!==''&&d.lat!=null)p=w2v(+d.lat,+d.lon,ktt());
    return p?{e:p[0],n:p[1],d:d}:null}
  function veDiemBdr(ctx,k){(BDRD||[]).forEach(function(p){var x=X(p.e),y=Y(p.n);if(x<-30||y<-30||x>cv.width+30||y>cv.height+30)return;
    ctx.beginPath();ctx.arc(x,y,8*k*CO_DIEM,0,7);ctx.fillStyle=p.d.xong?'#1a9e3a':'#e00000';ctx.fill();ctx.lineWidth=2.5*k;ctx.strokeStyle='#fff';ctx.stroke();
    var cs=(12+2*CO_DIEM)*k,dx=(8*CO_DIEM+3)*k;ctx.font='bold '+cs+'px Arial';ctx.textAlign='left';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=3*k;ctx.strokeText(p.d.so,x+dx,y);ctx.fillStyle=p.d.xong?'#0e6b25':'#a00000';ctx.fillText(p.d.so,x+dx,y)})}
  function diemBdrTai(x,y){var tot=null,dm=Math.max(22,8*CO_DIEM+12)*dprNow;(BDRD||[]).forEach(function(p){var dd=Math.hypot(X(p.e)-x,Y(p.n)-y);if(dd<dm){dm=dd;tot=p}});return tot}
  BD._bdr=function(){return BDRD};
  BD._xem=function(){return {V:V,cv:cv,X:X,Y:Y,cham:cham}};
  if(typeof window.bdrBanDoDiem==='function'){
    var xaNen=GOI?(gHien?gHien._xa:tachTenGoi(GOI.g).xa):'';
    window.bdrBanDoDiem(xaNen).then(function(ds){if(!document.body.contains(cv))return;
      BDRD=(ds||[]).map(doiDiem).filter(Boolean);
      if(tam){var t=doiDiem(tam);if(t){V={cx:t.e,cy:t.n,s:Math.max(V&&V.s||0,0.6)};luuXem()}}
      ve()}).catch(function(){});
  }
  veDsTim();ve();
}

/* ---------- 10. HỘP TÌM: nhập tọa độ · tìm lô · từ file ---------- */
function moTim(xong){
  var tab='tay',than=el('div',{}),nut={};
  var ov=el('div',{class:'xlov'},[el('div',{class:'xlbox bdf'},[el('div',{class:'gt',text:'🔍 Tìm điểm / vùng'}),
    el('div',{class:'bdtab'},[['tay','✍️ Nhập tọa độ'],['lo','🌲 Tìm lô'],['file','📂 Từ file']].map(function(t){return nut[t[0]]=el('button',{class:'s',text:t[1],onclick:function(){tab=t[0];veTab()}})})),
    than])]);
  var dong=function(){ov.remove()};
  function veTab(){Object.keys(nut).forEach(function(k){nut[k].className=k===tab?'p':'s'});than.innerHTML='';
    ({tay:tabTay,lo:tabLo,file:tabFile})[tab]()}
  /* --- nhập tay --- */
  function tabTay(){
    var ta=el('textarea',{rows:'6',placeholder:'Mỗi dòng một điểm, ví dụ:\n2135421 512345\nĐiểm 2: 2135890,5 ; 512901,2\n19.2512, 104.4987\n19°15\'04" 104°29\'55"'});
    var tenV=el('input',{type:'text',placeholder:'Vùng tìm'}),vungCk=el('input',{type:'checkbox'}),kq=el('div',{});
    var xem=function(){var a=ta.value.split(/\r?\n/),ok=[],loi=[];a.forEach(function(s,i){var d=docDong(s);if(!d)return;if(d.loi)loi.push('Dòng '+(i+1)+': '+d.loi);else ok.push(d)});return {ok:ok,loi:loi}};
    ta.oninput=function(){var r=xem();kq.innerHTML='';
      if(r.ok.length)kq.appendChild(el('div',{class:'hint',text:'Đọc được '+r.ok.length+' điểm'+(r.ok.length?': '+r.ok.slice(0,3).map(function(d){return (d.ten?d.ten+' ':'')+'X='+so(d.n,1)+' Y='+so(d.e,1)}).join(' · ')+(r.ok.length>3?' …':''):'')}));
      r.loi.slice(0,5).forEach(function(t){kq.appendChild(el('div',{class:'hint',style:'color:#b00',text:t}))})};
    than.appendChild(el('div',{},[
      el('div',{class:'hint',text:'Tọa độ VN-2000 (X, Y – mét, kinh tuyến trục của bản đồ nền, nhập X trước hay Y trước đều được) hoặc vĩ độ, kinh độ (độ thập phân / độ phút giây). Có thể ghi tên điểm ở đầu dòng.'}),
      ta,kq,
      el('label',{class:'ck',style:'display:flex;gap:8px;align-items:center;color:var(--tx)'},[vungCk,'Nối các điểm thành một vùng (từ 3 điểm trở lên) – tính diện tích, xem các lô trong vùng']),
      el('div',{},[tenV]),
      el('div',{style:'display:flex;gap:8px;margin-top:12px'},[el('button',{class:'p',text:'Hiện trên bản đồ',onclick:function(){
        var r=xem();if(!r.ok.length){alert(r.loi.length?r.loi.slice(0,5).join('\n'):'Chưa nhập tọa độ.');return}
        if(r.loi.length&&!confirm(r.loi.length+' dòng không đọc được:\n'+r.loi.slice(0,5).join('\n')+'\n\nVẫn hiện '+r.ok.length+' điểm đọc được?'))return;
        var moi=[];
        if(vungCk.checked){if(r.ok.length<3){alert('Cần ít nhất 3 điểm để nối thành vùng.');return}
          var ring=[];r.ok.forEach(function(d){ring.push(Math.round(d.e*10)/10,Math.round(d.n*10)/10)});
          moi.push(themTim({ten:tenV.value.trim()||'Vùng nhập tay',loai:'vung',ds:[[ring]]},'Nhập tay'))}
        else r.ok.forEach(function(d,i){moi.push(themTim({ten:d.ten||('Điểm '+(S.tim.length+1)),loai:'diem',ds:[[Math.round(d.e*10)/10,Math.round(d.n*10)/10]]},'Nhập tay'))});
        dong();xong(moi)}}),el('button',{class:'s',text:'Đóng',onclick:dong})])]));
    setTimeout(function(){try{ta.focus()}catch(e){}},50);
  }
  /* --- tìm lô theo tiểu khu, khoảnh, lô trong bản đồ nền đang mở --- */
  function tabLo(){
    if(!GOI){than.appendChild(el('div',{},[msgCard('Chưa mở bản đồ nền. Chọn xã ở ô trên cùng của màn bản đồ trước.',true),el('button',{class:'s',text:'Đóng',onclick:dong})]));return}
    var tk=el('input',{type:'text',placeholder:'VD: 595'}),kh=el('input',{type:'text',placeholder:'VD: 3'}),lo=el('input',{type:'text',placeholder:'VD: a'}),kq=el('div',{});
    var chuan=function(v){return String(v==null?'':v).trim().toLowerCase().replace(/^0+(?=\d)/,'')};
    var loc=function(){var a=chuan(tk.value),b=chuan(kh.value),c=chuan(lo.value);if(!a&&!b&&!c)return [];
      return GOI.lo.filter(function(l){return (!a||chuan(l.tt[0])===a)&&(!b||chuan(l.tt[1])===b)&&(!c||chuan(l.tt[2])===c)})};
    var nutT=el('button',{class:'p',text:'Hiện trên bản đồ',onclick:function(){var ds=loc();if(!ds.length){alert('Không tìm thấy lô nào.');return}
      if(ds.length>300){alert('Tìm thấy '+ds.length+' lô – quá nhiều. Hãy ghi thêm khoảnh hoặc lô.');return}
      var t=[tk.value.trim()?'TK '+tk.value.trim():'',kh.value.trim()?'khoảnh '+kh.value.trim():'',lo.value.trim()?'lô '+lo.value.trim():''].filter(Boolean).join(', ');
      var vung=ds.map(function(l){return l.r.map(function(a){var b=[];for(var i=0;i<a.length;i+=2)b.push(Math.round((a[i]+GOI.ox)*10)/10,Math.round((a[i+1]+GOI.oy)*10)/10);return b})});
      var tt=null;if(ds.length===1){var l=ds[0];tt={'Tiểu khu':l.tt[0],'Khoảnh':l.tt[1],'Lô':l.tt[2]};if(l.tt[3])tt['Trạng thái']=l.tt[3]+(TT_TEN[String(l.tt[3]).toUpperCase()]?' – '+TT_TEN[String(l.tt[3]).toUpperCase()]:'');
        if(l.cot&&l.tc)l.cot.forEach(function(c,j){var v=l.tc[j];if(v!==''&&v!=null&&v!=='0')tt[c.n]=String(v)})}
      var T=themTim({ten:(t||'Lô')+(ds.length>1?' ('+ds.length+' lô)':''),loai:'vung',ds:vung,tt:tt},GOI.g.ten);
      dong();xong([T])}});
    var dem=function(){var ds=loc(),s=0;ds.forEach(function(l){s+=l.tt[4]!=null?+l.tt[4]:0});kq.innerHTML='';
      if(tk.value||kh.value||lo.value)kq.appendChild(el('div',{class:'hint',text:ds.length?'Tìm thấy '+ds.length+' lô'+(s?' – tổng '+soVN(s,2)+' ha':'')+(ds.length<=6?': '+ds.map(function(l){return 'TK '+l.tt[0]+'/k'+l.tt[1]+'/lô '+l.tt[2]+(l.tt[3]?' '+l.tt[3]:'')}).join('; '):''):'Không có lô nào khớp trong '+GOI.g.ten+'.'}))};
    [tk,kh,lo].forEach(function(o){o.oninput=dem});
    than.appendChild(el('div',{},[el('div',{class:'hint',text:'Tìm trong bản đồ nền đang mở: '+GOI.g.ten+'. Ghi một, hai hoặc cả ba ô.'}),
      el('div',{class:'hang'},[el('div',{},[el('label',{text:'Tiểu khu'}),tk]),el('div',{},[el('label',{text:'Khoảnh'}),kh]),el('div',{},[el('label',{text:'Lô'}),lo])]),kq,
      el('div',{style:'display:flex;gap:8px;margin-top:12px'},[nutT,el('button',{class:'s',text:'Đóng',onclick:dong})])]));
  }
  /* --- từ file --- */
  function tabFile(){
    var oF=el('input',{type:'file',multiple:'multiple',style:'display:none'}),kq=el('div',{});
    oF.onchange=function(){var fs=[].slice.call(oF.files);oF.value='';if(!fs.length)return;kq.innerHTML='';kq.appendChild(el('div',{class:'hint',text:'Đang đọc…'}));
      docFileTim(fs).then(function(ds){kq.innerHTML='';
        if(!ds.length){kq.appendChild(el('div',{class:'hint',style:'color:#b00',text:'Không tìm thấy điểm, đường hay vùng nào trong file.'}));return}
        if(GOI){var b=GOI.g.bbox,xa=ds.filter(function(it){var h=hopTim([it]);return h&&(h[2]<b[0]-20000||h[0]>b[2]+20000||h[3]<b[1]-20000||h[1]>b[3]+20000)}).length;
          if(xa===ds.length)kq.appendChild(el('div',{class:'hint',style:'color:#a05a00',text:'⚠️ Các đối tượng trong file nằm xa bản đồ nền đang mở ('+GOI.g.ten+'). Kiểm tra lại hệ tọa độ / kinh tuyến trục của file.'}))}
        var cks=[],tat=el('input',{type:'checkbox'});tat.checked=true;
        tat.onchange=function(){cks.forEach(function(c){c.checked=tat.checked})};
        var bang=el('div',{style:'max-height:40vh;overflow:auto;margin:6px 0'},ds.slice(0,2000).map(function(it){
          var c=el('input',{type:'checkbox'});c.checked=true;cks.push(c);
          var mo=it.loai==='diem'?(it.ds.length>1?it.ds.length+' điểm':'Điểm'):it.loai==='vung'?(function(){var s=0;it.ds.forEach(function(p){s+=dienTich(p)});return 'Vùng '+soVN(s/10000,2)+' ha'})():'Đường';
          return el('label',{style:'display:flex;gap:8px;align-items:flex-start;padding:5px 0;border-bottom:1px solid var(--line);color:var(--tx)'},[c,el('div',{},[el('div',{text:it.ten}),el('div',{class:'hint',text:mo+' · '+it.file})])])}));
        kq.appendChild(el('div',{class:'gt',text:'Đọc được '+ds.length+' đối tượng'+(ds.loi&&ds.loi.length?' (bỏ '+ds.loi.length+' dòng tọa độ sai)':'')}));
        if(ds.length>2000)kq.appendChild(el('div',{class:'hint',text:'Chỉ hiện 2000 đối tượng đầu.'}));
        kq.appendChild(el('label',{style:'display:flex;gap:8px;align-items:center;color:var(--tx)'},[tat,'Chọn tất cả']));
        kq.appendChild(bang);
        kq.appendChild(el('div',{style:'display:flex;gap:8px'},[el('button',{class:'p',text:'Hiện trên bản đồ',onclick:function(){
          var moi=[];ds.slice(0,2000).forEach(function(it,i){if(cks[i].checked)moi.push(themTim(it))});if(!moi.length){alert('Chưa chọn đối tượng nào.');return}dong();xong(moi)}})]));
      }).catch(function(e){kq.innerHTML='';kq.appendChild(el('div',{style:'color:#b00;white-space:pre-wrap',text:'Không đọc được file: '+errMsg(e)}))})};
    than.appendChild(el('div',{},[
      el('div',{class:'hint',text:'Đọc được: Excel (.xlsx) và CSV – bảng có cột X, Y (VN-2000) hoặc Vĩ độ, Kinh độ; cột Tên/Số hiệu (nếu có); cột "Vùng" (nếu có) – các điểm cùng mã vùng được nối thành vùng. GeoJSON, KML, KMZ, GPX, SHP (chọn cả .shp và .dbf), MapInfo MIF (chọn cả .mif và .mid), ZIP chứa các file đó (vTools, QGIS).'}),
      el('div',{class:'hint',text:'File MapInfo .TAB là dạng nhị phân, điện thoại không đọc được: trong MapInfo dùng Table → Export → MapInfo Interchange (*.mif), hoặc trong QGIS: Export → Save Features As… → GeoJSON.'}),
      el('div',{style:'display:flex;gap:8px;margin:10px 0'},[el('button',{class:'p',text:'📂 Chọn file',onclick:function(){oF.click()}}),el('button',{class:'s',text:'Đóng',onclick:dong})]),oF,kq]));
  }
  document.body.appendChild(ov);veTab();
}

BD._t={gps:function(){return {GPS:GPS,dangBat:GPS_ID!==null,soNghe:GPS_NGHE.length}},giaiMa:giaiMa,docGpx:docGpx,docKml:docKml,docGeoJson:docGeoJson,docMif:docMif,
  moZip:moZip,nhomGoi:nhomGoi,S:function(){return S},goi:function(){return GOI},datGoi:function(g){GOI=giaiMa(g)},nap:nap,loTai:loTai,loTrongVung:loTrongVung,manXem:function(){manXem()},moTim:moTim,capToaDo:capToaDo};
})();
