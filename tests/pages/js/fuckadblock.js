/* stand-in for FuckAdBlock 3.2.1: always "detects" */
(function(w){function F(){this.d=[];this.n=[];}
F.prototype.onDetected=function(f){var s=this;setTimeout(function(){f()},10);return this};
F.prototype.onNotDetected=function(f){return this};
w.FuckAdBlock=F;w.fuckAdBlock=new F();})(window);
