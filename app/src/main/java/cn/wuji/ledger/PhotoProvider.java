package cn.wuji.ledger;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

public final class PhotoProvider extends ContentProvider {
    static final Uri URI = Uri.parse("content://cn.wuji.ledger.camera/capture.jpg");
    static File file(Context c) {return new File(c.getCacheDir(),"capture.jpg");}
    public boolean onCreate(){return true;}
    public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        if (!URI.equals(uri)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.parseMode(mode));
    }
    public String getType(Uri uri){return "image/jpeg";}
    public Cursor query(Uri u,String[] columns,String where,String[] args,String order){
        MatrixCursor cursor=new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE});
        cursor.addRow(new Object[]{"capture.jpg",file(getContext()).length()});
        return cursor;
    }
    public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    public int delete(Uri u,String s,String[] a){return 0;}
    public int update(Uri u,ContentValues v,String s,String[] a){return 0;}
}
