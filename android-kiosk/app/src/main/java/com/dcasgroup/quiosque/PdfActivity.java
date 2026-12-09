package com.dcasgroup.quiosque;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.os.Bundle;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.File;

public final class PdfActivity extends Activity {
    private PdfRenderer renderer; private ParcelFileDescriptor descriptor; private Bitmap bitmap;
    private ImageView image; private TextView status; private Button previous, next; private int index;
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved); getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(5894);
        LinearLayout layout = new LinearLayout(this); layout.setOrientation(1); layout.setBackgroundColor(Color.rgb(231,239,247));
        image = new ImageView(this); image.setScaleType(ImageView.ScaleType.FIT_CENTER); layout.addView(image,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout controls = new LinearLayout(this); status = new TextView(this); status.setGravity(17);
        previous = button("Anterior", () -> { index--; render(); }); next = button("Próxima", () -> { index++; render(); });
        controls.addView(previous); controls.addView(status,new LinearLayout.LayoutParams(0,-2,1)); controls.addView(next); controls.addView(button("Fechar",this::finish)); layout.addView(controls); setContentView(layout);
        try {
            File folder=getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            File file=new File(folder,getIntent().getStringExtra("name")).getCanonicalFile();
            if (!file.getParentFile().equals(folder.getCanonicalFile()) || !file.getName().endsWith(".pdf")) throw new SecurityException();
            descriptor=ParcelFileDescriptor.open(file,ParcelFileDescriptor.MODE_READ_ONLY); renderer=new PdfRenderer(descriptor); render();
        } catch (Exception e) { status.setText("Não foi possível abrir o PDF."); previous.setEnabled(false); next.setEnabled(false); }
    }
    private Button button(String text,Runnable action) { Button b=new Button(this); b.setText(text); b.setTextSize(12); b.setOnClickListener(v->action.run()); return b; }
    private void render() {
        if (renderer==null || renderer.getPageCount()==0) return;
        index=Math.max(0,Math.min(index,renderer.getPageCount()-1));
        try (PdfRenderer.Page page=renderer.openPage(index)) {
            int width=Math.min(1600,Math.max(800,getResources().getDisplayMetrics().widthPixels));
            int height=Math.max(1,(int)((float)width/page.getWidth()*page.getHeight()));
            // Bound allocations for unusually tall or malformed documents.
            if (height>2400) { width=Math.max(1,width*2400/height); height=2400; }
            Bitmap fresh=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888); fresh.eraseColor(Color.WHITE);
            page.render(fresh,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY); image.setImageBitmap(fresh);
            if (bitmap!=null) bitmap.recycle(); bitmap=fresh;
            status.setText((index+1)+" / "+renderer.getPageCount()); previous.setEnabled(index>0); next.setEnabled(index<renderer.getPageCount()-1);
        }
    }
    @Override protected void onDestroy() { image.setImageDrawable(null); if(bitmap!=null)bitmap.recycle(); if(renderer!=null)renderer.close(); try{if(descriptor!=null)descriptor.close();}catch(Exception ignored){} super.onDestroy(); }
}
