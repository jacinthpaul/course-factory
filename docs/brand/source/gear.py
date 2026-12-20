import math,sys
def gear(cx,cy,ro,ri,n,tw=0.45):
    pts=[]
    for i in range(n):
        a=2*math.pi*i/n; s=2*math.pi/n
        for f,r in [(-tw/2*0.8,ro),(tw/2*0.8,ro),(tw/2*1.25,ri),(s-tw/2*1.25,ri)]:
            pts.append((cx+r*math.cos(a+f),cy+r*math.sin(a+f)))
    return "M"+" L".join(f"{x:.2f} {y:.2f}" for x,y in pts)+"Z"
if __name__ == "__main__": print(gear(60,68,34,27,10))
